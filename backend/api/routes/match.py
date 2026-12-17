"""FEFO compatibility & transit-safe matching route (POST /match/search)."""

from __future__ import annotations

import time
from typing import Optional

from boto3.dynamodb.conditions import Key
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from ..auth import BankIdentity, get_current_bank
from ..services.compatibility import (
    VALID_BLOOD_GROUPS,
    get_compatible_donor_groups,
    get_component_rule,
)
from ..services.db import (
    bank_pk,
    get_clinical_buffer_seconds,
    get_table,
    gsi1_pk,
)
from ..services.scoring import (
    compute_fefo_score,
    compute_transit_minutes,
    default_max_transit_minutes,
    is_unit_clinically_safe,
)

router = APIRouter(tags=["Matching"])


class MatchSearchRequest(BaseModel):
    component: str
    bloodGroup: str
    unitsNeeded: int = Field(default=1, ge=1, le=20)
    maxTransitMinutes: Optional[int] = Field(default=None, ge=10, le=360)
    includeCompatible: bool = True


@router.post("/match/search")
def search_matches(payload: MatchSearchRequest, bank: BankIdentity = Depends(get_current_bank)):
    """Run component-aware ABO/Rh matcher with FEFO ranking and safety-margin filtering."""
    if payload.bloodGroup not in VALID_BLOOD_GROUPS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid ABO/Rh blood group.")
    try:
        get_component_rule(payload.component)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    table = get_table()
    req_profile = table.get_item(Key={"PK": bank_pk(bank.bank_id), "SK": "PROFILE"}).get("Item")
    if not req_profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requesting bank profile not found.")

    req_lat = float(req_profile["lat"])
    req_lng = float(req_profile["lng"])
    req_city = str(req_profile.get("city", bank.city))

    max_transit = payload.maxTransitMinutes or default_max_transit_minutes(payload.component)
    compat_groups = get_compatible_donor_groups(
        payload.component,
        payload.bloodGroup,
        include_compatible=payload.includeCompatible,
    )

    now = int(time.time())
    buffer_secs = get_clinical_buffer_seconds()
    evaluated_count = 0
    rejected_unsafe_expiry = 0
    candidates = []

    for compat in compat_groups:
        resp = table.query(
            IndexName="GSI1",
            KeyConditionExpression=Key("GSI1PK").eq(
                gsi1_pk(req_city, payload.component, compat.donor_blood_group)
            )
            & Key("GSI1SK").begins_with("AVAILABLE#"),
        )
        for item in resp.get("Items", []):
            if item.get("bankId") == bank.bank_id:
                continue

            evaluated_count += 1
            unit_lat = float(item["lat"])
            unit_lng = float(item["lng"])
            distance_km, transit_mins = compute_transit_minutes(req_lat, req_lng, unit_lat, unit_lng)

            expires_at = int(item["expiresAt"])
            safe, reject_reason = is_unit_clinically_safe(
                expires_at_epoch=expires_at,
                now_epoch=now,
                transit_minutes=transit_mins,
                max_transit_minutes=max_transit,
                buffer_seconds=buffer_secs,
            )
            if not safe:
                if reject_reason == "UNSAFE_EXPIRY_MARGIN":
                    rejected_unsafe_expiry += 1
                continue

            hours_rem = round((expires_at - now) / 3600.0, 1)
            score, breakdown = compute_fefo_score(
                hours_remaining=hours_rem,
                transit_minutes=transit_mins,
                max_transit_minutes=max_transit,
                compat_score=compat.compatibility_score,
                component_code=payload.component,
            )
            candidates.append(
                {
                    "unitId": item["unitId"],
                    "bankId": item["bankId"],
                    "bankName": item.get("bankName", item["bankId"]),
                    "component": item["component"],
                    "bloodGroup": item["bloodGroup"],
                    "hoursRemaining": hours_rem,
                    "estimatedTransitMins": transit_mins,
                    "distanceKm": distance_km,
                    "matchType": compat.match_type,
                    "warning": compat.clinical_warning,
                    "score": score,
                    "scoreBreakdown": breakdown,
                    "version": int(item.get("version", 1)),
                }
            )

    candidates.sort(key=lambda c: (-c["score"], c["hoursRemaining"]))
    return {
        "requestBankId": bank.bank_id,
        "evaluatedCount": evaluated_count,
        "rejectedUnsafeExpiry": rejected_unsafe_expiry,
        "candidates": candidates,
    }
