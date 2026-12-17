"""Transfer lifecycle routes: claim, list, dispatch, receive, cancel, and S3 audit receipt."""

from __future__ import annotations

import time
from typing import Optional

from boto3.dynamodb.conditions import Key
from fastapi import APIRouter, Depends, Header, HTTPException, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from ..auth import BankIdentity, get_current_bank
from ..services.audit import (
    build_nbtc_receipt,
    generate_presigned_receipt_url,
    upload_audit_receipt,
)
from ..services.compatibility import validate_transport_temp
from ..services.db import (
    bank_pk,
    get_table,
    gsi1_sk,
    gsi2_pk,
    gsi2_sk,
    gsi3_pk,
    gsi3_sk,
    transfer_pk,
    unit_pk,
)
from ..services.transactions import UnitConflictError, cancel_transfer_atomic, claim_units_atomic

router = APIRouter(tags=["Transfers"])


class ClaimUnitItem(BaseModel):
    unitId: str
    version: int = Field(..., ge=1)


class ClaimTransferRequest(BaseModel):
    units: list[ClaimUnitItem] = Field(..., min_length=1, max_length=20)
    reason: str = Field(default="Urgent clinical transfusion", min_length=3, max_length=256)


class DispatchTransferRequest(BaseModel):
    dispatchTempC: float
    courierName: Optional[str] = None
    vehicleNo: Optional[str] = None


class ReceiveTransferRequest(BaseModel):
    arrivalTempC: float


@router.post("/transfers/claim", status_code=status.HTTP_201_CREATED)
def claim_transfer(
    payload: ClaimTransferRequest,
    idempotency_key: str = Header(..., alias="Idempotency-Key", min_length=8),
    bank: BankIdentity = Depends(get_current_bank),
):
    """Atomically reserve 1..N units via DynamoDB TransactWriteItems."""
    table = get_table()
    rec_profile = table.get_item(Key={"PK": bank_pk(bank.bank_id), "SK": "PROFILE"}).get("Item")
    rec_city = str(rec_profile.get("city", bank.city)) if rec_profile else bank.city
    rec_state = str(rec_profile.get("state", "Maharashtra")) if rec_profile else "Maharashtra"

    try:
        result = claim_units_atomic(
            idempotency_key=idempotency_key,
            recipient_bank_id=bank.bank_id,
            recipient_city=rec_city,
            recipient_state=rec_state,
            reason=payload.reason,
            units_to_claim=[u.model_dump() for u in payload.units],
        )
        return result
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except UnitConflictError as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "error": "UNIT_ALREADY_CLAIMED",
                "message": str(exc),
                "conflictedUnitIds": exc.conflicted_unit_ids,
                "fallbackCandidates": exc.fallback_candidates,
            },
        )


@router.get("/transfers/my-bank")
def list_my_transfers(bank: BankIdentity = Depends(get_current_bank)):
    """List outgoing (supplier) and incoming (recipient) transfers for the authenticated bank."""
    table = get_table()
    outgoing_resp = table.query(
        IndexName="GSI2",
        KeyConditionExpression=Key("GSI2PK").eq(gsi2_pk(bank.bank_id)) & Key("GSI2SK").begins_with("TRANSFER#"),
    )
    incoming_refs = table.query(
        IndexName="GSI2",
        KeyConditionExpression=Key("GSI2PK").eq(gsi2_pk(bank.bank_id)) & Key("GSI2SK").begins_with("INCOMING#"),
    ).get("Items", [])

    incoming_transfers = []
    for ref in incoming_refs:
        tr = table.get_item(Key={"PK": transfer_pk(ref["transferId"]), "SK": "METADATA"}).get("Item")
        if tr:
            incoming_transfers.append(tr)

    outgoing = sorted(outgoing_resp.get("Items", []), key=lambda x: int(x.get("createdAt", 0)), reverse=True)
    incoming = sorted(incoming_transfers, key=lambda x: int(x.get("createdAt", 0)), reverse=True)
    return {"bankId": bank.bank_id, "incoming": incoming, "outgoing": outgoing}


@router.post("/transfers/{transfer_id}/dispatch")
def dispatch_transfer(
    transfer_id: str,
    payload: DispatchTransferRequest,
    bank: BankIdentity = Depends(get_current_bank),
):
    """Validate cold-box dispatch temperature and transition transfer to IN_TRANSIT."""
    table = get_table()
    tr = table.get_item(Key={"PK": transfer_pk(transfer_id), "SK": "METADATA"}).get("Item")
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")
    if tr["supplierBankId"] != bank.bank_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the supplier bank can dispatch.")
    if tr["status"] != "RESERVED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Transfer status must be RESERVED to dispatch (current: {tr['status']}).",
        )

    valid_temp, msg = validate_transport_temp(tr["component"], payload.dispatchTempC)
    if not valid_temp:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    now = int(time.time())
    table.update_item(
        Key={"PK": transfer_pk(transfer_id), "SK": "METADATA"},
        UpdateExpression=(
            "SET #status = :inTransit, dispatchTempC = :temp, dispatchedAt = :now, "
            "courierName = :courier, vehicleNo = :veh, GSI2SK = :gsi2sk"
        ),
        ExpressionAttributeNames={"#status": "status"},
        ExpressionAttributeValues={
            ":inTransit": "IN_TRANSIT",
            ":temp": str(payload.dispatchTempC),
            ":now": now,
            ":courier": payload.courierName or "Internal Cold-Chain Courier",
            ":veh": payload.vehicleNo or "UNSPECIFIED",
            ":gsi2sk": gsi2_sk("TRANSFER", "IN_TRANSIT", tr["createdAt"]),
        },
    )

    for uid in tr.get("unitIds", []):
        u = table.get_item(Key={"PK": unit_pk(uid), "SK": "METADATA"}).get("Item")
        if u:
            table.update_item(
                Key={"PK": unit_pk(uid), "SK": "METADATA"},
                UpdateExpression="SET #status = :inTransit, GSI1SK = :gsi1sk, GSI3PK = :gsi3pk",
                ExpressionAttributeNames={"#status": "status"},
                ExpressionAttributeValues={
                    ":inTransit": "IN_TRANSIT",
                    ":gsi1sk": gsi1_sk("IN_TRANSIT", int(u["expiresAt"])),
                    ":gsi3pk": gsi3_pk("IN_TRANSIT"),
                },
            )

    return {"transferId": transfer_id, "status": "IN_TRANSIT", "message": msg}


@router.post("/transfers/{transfer_id}/receive")
def receive_transfer(
    transfer_id: str,
    payload: ReceiveTransferRequest,
    bank: BankIdentity = Depends(get_current_bank),
):
    """Validate arrival temperature, mark RECEIVED, and store SHA-256 NBTC Form A/B receipt in S3."""
    table = get_table()
    tr = table.get_item(Key={"PK": transfer_pk(transfer_id), "SK": "METADATA"}).get("Item")
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")
    if tr["recipientBankId"] != bank.bank_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the recipient bank can confirm receipt.")
    if tr["status"] != "IN_TRANSIT":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Transfer must be IN_TRANSIT to confirm receipt (current: {tr['status']}).",
        )

    valid_temp, msg = validate_transport_temp(tr["component"], payload.arrivalTempC)
    if not valid_temp:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    units = []
    for uid in tr.get("unitIds", []):
        u = table.get_item(Key={"PK": unit_pk(uid), "SK": "METADATA"}).get("Item")
        if u:
            units.append(u)

    now = int(time.time())
    receipt = build_nbtc_receipt(
        transfer=tr,
        units=units,
        arrival_temp_c=payload.arrivalTempC,
        temp_range_valid=True,
        received_at_epoch=now,
    )
    s3_key = upload_audit_receipt(transfer_id, receipt)

    table.update_item(
        Key={"PK": transfer_pk(transfer_id), "SK": "METADATA"},
        UpdateExpression=(
            "SET #status = :received, arrivalTempC = :temp, completedAt = :now, "
            "auditS3Key = :s3key, integritySha256 = :sha, GSI2SK = :gsi2sk"
        ),
        ExpressionAttributeNames={"#status": "status"},
        ExpressionAttributeValues={
            ":received": "RECEIVED",
            ":temp": str(payload.arrivalTempC),
            ":now": now,
            ":s3key": s3_key,
            ":sha": receipt["integritySha256"],
            ":gsi2sk": gsi2_sk("TRANSFER", "RECEIVED", tr["createdAt"]),
        },
    )

    for u in units:
        table.update_item(
            Key={"PK": unit_pk(u["unitId"]), "SK": "METADATA"},
            UpdateExpression="SET #status = :received, GSI1SK = :gsi1sk, GSI3PK = :gsi3pk, GSI3SK = :gsi3sk",
            ExpressionAttributeNames={"#status": "status"},
            ExpressionAttributeValues={
                ":received": "RECEIVED",
                ":gsi1sk": gsi1_sk("RECEIVED", int(u["expiresAt"])),
                ":gsi3pk": gsi3_pk("RECEIVED"),
                ":gsi3sk": gsi3_sk(int(u["expiresAt"]), u["unitId"]),
            },
        )

    return {
        "transferId": transfer_id,
        "status": "RECEIVED",
        "auditS3Key": s3_key,
        "integritySha256": receipt["integritySha256"],
        "receipt": receipt,
    }


@router.post("/transfers/{transfer_id}/cancel")
def cancel_transfer(transfer_id: str, bank: BankIdentity = Depends(get_current_bank)):
    """Atomically release RESERVED lease back to AVAILABLE."""
    table = get_table()
    tr = table.get_item(Key={"PK": transfer_pk(transfer_id), "SK": "METADATA"}).get("Item")
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")
    if bank.bank_id not in {tr["recipientBankId"], tr["supplierBankId"]}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to cancel this transfer.")
    if tr["status"] != "RESERVED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot cancel transfer in status {tr['status']}.",
        )

    cancel_transfer_atomic(tr)
    return {"transferId": transfer_id, "status": "CANCELLED"}


@router.get("/transfers/{transfer_id}/receipt")
def get_transfer_receipt(transfer_id: str, bank: BankIdentity = Depends(get_current_bank)):
    """Return 5-minute S3 SigV4 presigned URL for an audited transfer receipt."""
    table = get_table()
    tr = table.get_item(Key={"PK": transfer_pk(transfer_id), "SK": "METADATA"}).get("Item")
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")
    if bank.bank_id not in {tr["recipientBankId"], tr["supplierBankId"]}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this receipt.")

    s3_key = tr.get("auditS3Key")
    if not s3_key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audit receipt not yet generated.")

    presigned_url = generate_presigned_receipt_url(s3_key, expires_in=300)
    return {
        "transferId": transfer_id,
        "auditS3Key": s3_key,
        "integritySha256": tr.get("integritySha256"),
        "presignedUrl": presigned_url,
        "expiresInSeconds": 300,
    }
