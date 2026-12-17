"""NBTC Form A/B canonical JSON receipt generation, SHA-256 integrity hashing, and S3 SigV4 URLs."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any

from .db import get_audit_bucket_name, get_s3_client


def _iso_utc(epoch: int | float) -> str:
    return datetime.fromtimestamp(int(epoch), tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def build_nbtc_receipt(
    *,
    transfer: dict[str, Any],
    units: list[dict[str, Any]],
    arrival_temp_c: float,
    temp_range_valid: bool,
    received_at_epoch: int,
) -> dict[str, Any]:
    """Construct canonical NBTC Form A/B digital transfer receipt with SHA-256 digest."""
    state_raw = (units[0].get("state") if units else "") or "Maharashtra"
    authority = f"SBTC_{state_raw.strip().upper().replace(' ', '_')}"

    core_payload = {
        "schemaVersion": "1.0",
        "nbtcReference": "D.O. No. S-12015/04/2015-NBTC",
        "transferId": transfer["transferId"],
        "interStateFlag": bool(transfer.get("interStateFlag", False)),
        "reportingAuthority": authority,
        "formATransferRequest": {
            "recipientBankId": transfer["recipientBankId"],
            "requestedAt": _iso_utc(transfer["createdAt"]),
            "reason": transfer.get("reason", "Urgent clinical transfusion"),
        },
        "formBIssueAndReceipt": {
            "supplierBankId": transfer["supplierBankId"],
            "units": [
                {
                    "unitId": u["unitId"],
                    "component": u["component"],
                    "bloodGroup": u["bloodGroup"],
                    "segmentNo": u["segmentNo"],
                    "ttiStatus": u["ttiStatus"],
                    "expiresAt": _iso_utc(u["expiresAt"]),
                }
                for u in units
            ],
            "dispatchTempC": float(transfer["dispatchTempC"]),
            "arrivalTempC": float(arrival_temp_c),
            "tempRangeValid": bool(temp_range_valid),
            "dispatchedAt": _iso_utc(transfer["dispatchedAt"]),
            "receivedAt": _iso_utc(received_at_epoch),
        },
    }

    canonical_bytes = json.dumps(core_payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    digest = hashlib.sha256(canonical_bytes).hexdigest()
    return {**core_payload, "integritySha256": digest}


def upload_audit_receipt(transfer_id: str, receipt: dict[str, Any]) -> str:
    """Persist receipt JSON to S3 audit vault and return the S3 object key."""
    bucket = get_audit_bucket_name()
    key = f"transfers/{transfer_id}/receipt.json"
    if not bucket:
        return key

    s3 = get_s3_client()
    s3.put_object(
        Bucket=bucket,
        Key=key,
        Body=json.dumps(receipt, indent=2).encode("utf-8"),
        ContentType="application/json",
        Metadata={"integrity-sha256": receipt["integritySha256"]},
    )
    return key


def generate_presigned_receipt_url(s3_key: str, expires_in: int = 300) -> str:
    """Generate a 5-minute S3 SigV4 presigned GET URL for the audit receipt."""
    bucket = get_audit_bucket_name()
    if not bucket:
        return f"https://example.invalid/{s3_key}"

    s3 = get_s3_client()
    return s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": bucket, "Key": s3_key},
        ExpiresIn=expires_in,
    )
