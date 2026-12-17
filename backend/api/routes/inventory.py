"""Inventory & Blood Bank profile routes (/banks/me, /inventory/units, /inventory/my-bank)."""

from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from boto3.dynamodb.conditions import Key
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from ..auth import BankIdentity, get_current_bank
from ..services.compatibility import VALID_BLOOD_GROUPS, get_component_rule
from ..services.db import (
    bank_pk,
    get_table,
    gsi1_pk,
    gsi1_sk,
    gsi2_pk,
    gsi2_sk,
    gsi3_pk,
    gsi3_sk,
    unit_pk,
)

router = APIRouter(tags=["Inventory"])


class RegisterUnitRequest(BaseModel):
    component: str = Field(..., description="Component code, e.g. RDP, SDP, PRBC_SAGM")
    bloodGroup: str = Field(..., description="ABO/Rh group, e.g. B+, O-")
    segmentNo: str = Field(..., min_length=3, max_length=64)
    ttiStatus: str = Field(..., description="Must be NON_REACTIVE")
    collectedAtIso: Optional[str] = None
    expiresAtIso: Optional[str] = None
    storageTempC: Optional[float] = None


def _parse_iso_epoch(iso_str: str) -> int:
    normalized = iso_str.strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return int(dt.timestamp())


@router.get("/banks/me")
def get_my_bank(bank: BankIdentity = Depends(get_current_bank)):
    """Return active authenticated bank profile and inventory KPI summary."""
    table = get_table()
    profile = table.get_item(Key={"PK": bank_pk(bank.bank_id), "SK": "PROFILE"}).get("Item")
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bank profile not found.")

    inv_resp = table.query(
        IndexName="GSI2",
        KeyConditionExpression=Key("GSI2PK").eq(gsi2_pk(bank.bank_id)) & Key("GSI2SK").begins_with("UNIT#"),
    )
    now = int(time.time())
    items = inv_resp.get("Items", [])
    available = [u for u in items if u.get("status") == "AVAILABLE" and int(u.get("expiresAt", 0)) > now]
    critical_12h = [u for u in available if int(u.get("expiresAt", 0)) - now <= 43200]
    reserved = [u for u in items if u.get("status") == "RESERVED"]
    rescued = [u for u in items if u.get("status") == "RECEIVED"]

    return {
        "bank": profile,
        "kpis": {
            "availableCount": len(available),
            "critical12hCount": len(critical_12h),
            "reservedCount": len(reserved),
            "rescuedCount": len(rescued),
        },
    }


@router.post("/inventory/units", status_code=status.HTTP_201_CREATED)
def register_unit(payload: RegisterUnitRequest, bank: BankIdentity = Depends(get_current_bank)):
    """Register a TTI-verified blood unit and compute clinical shelf-life expiry."""
    if payload.ttiStatus.strip().upper() != "NON_REACTIVE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only TTI NON_REACTIVE units may be registered for inter-bank transfer.",
        )

    if payload.bloodGroup not in VALID_BLOOD_GROUPS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid ABO/Rh blood group.")

    try:
        rule = get_component_rule(payload.component)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if payload.storageTempC is not None:
        if not (rule.storage_temp_min_c <= payload.storageTempC <= rule.storage_temp_max_c):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Storage temperature {payload.storageTempC}°C outside clinical range "
                    f"[{rule.storage_temp_min_c}°C, {rule.storage_temp_max_c}°C] for {payload.component}."
                ),
            )

    now = int(time.time())
    collected_at = _parse_iso_epoch(payload.collectedAtIso) if payload.collectedAtIso else now
    if payload.expiresAtIso:
        expires_at = _parse_iso_epoch(payload.expiresAtIso)
    else:
        expires_at = collected_at + (rule.shelf_life_hours * 3600)

    if expires_at <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot register an already expired unit.")

    table = get_table()
    profile = table.get_item(Key={"PK": bank_pk(bank.bank_id), "SK": "PROFILE"}).get("Item")
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Authenticated bank profile not found.")

    unit_id = f"u_{uuid.uuid4().hex[:8]}"
    city = str(profile.get("city", bank.city))
    state = str(profile.get("state", "Maharashtra"))

    unit_item = {
        "PK": unit_pk(unit_id),
        "SK": "METADATA",
        "GSI1PK": gsi1_pk(city, payload.component, payload.bloodGroup),
        "GSI1SK": gsi1_sk("AVAILABLE", expires_at),
        "GSI2PK": gsi2_pk(bank.bank_id),
        "GSI2SK": gsi2_sk("UNIT", "AVAILABLE", expires_at),
        "GSI3PK": gsi3_pk("AVAILABLE"),
        "GSI3SK": gsi3_sk(expires_at, unit_id),
        "unitId": unit_id,
        "bankId": bank.bank_id,
        "bankName": profile.get("name", bank.bank_id),
        "city": city,
        "state": state,
        "lat": profile["lat"],
        "lng": profile["lng"],
        "component": payload.component,
        "bloodGroup": payload.bloodGroup,
        "segmentNo": payload.segmentNo.strip(),
        "ttiStatus": "NON_REACTIVE",
        "collectedAt": collected_at,
        "expiresAt": expires_at,
        "status": "AVAILABLE",
        "version": 1,
        "alertSent12h": False,
        "ttlEpoch": expires_at + 604800,
    }
    table.put_item(Item=unit_item)
    return {"unit": unit_item}


@router.get("/inventory/my-bank")
def get_my_inventory(bank: BankIdentity = Depends(get_current_bank)):
    """List bank inventory grouped by expiry urgency (<6h, <12h, >12h)."""
    table = get_table()
    resp = table.query(
        IndexName="GSI2",
        KeyConditionExpression=Key("GSI2PK").eq(gsi2_pk(bank.bank_id)) & Key("GSI2SK").begins_with("UNIT#"),
    )
    now = int(time.time())
    units = resp.get("Items", [])
    enriched = []
    for u in units:
        exp = int(u.get("expiresAt", 0))
        hours_rem = round((exp - now) / 3600.0, 1)
        if hours_rem <= 6:
            urgency = "CRITICAL_6H"
        elif hours_rem <= 12:
            urgency = "URGENT_12H"
        elif hours_rem <= 24:
            urgency = "WATCH_24H"
        else:
            urgency = "NORMAL"
        enriched.append({**u, "hoursRemaining": hours_rem, "urgency": urgency})

    enriched.sort(key=lambda x: int(x.get("expiresAt", 0)))
    return {"bankId": bank.bank_id, "count": len(enriched), "units": enriched}
