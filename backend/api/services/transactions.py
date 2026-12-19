"""Atomic DynamoDB TransactWriteItems reservation locking and 409 fallback handling."""

from __future__ import annotations

import time
import uuid
from typing import Any

from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

from .db import (
    from_ddb,
    get_clinical_buffer_seconds,
    get_dynamodb_client,
    get_lease_duration_seconds,
    get_table,
    get_table_name,
    gsi1_pk,
    gsi1_sk,
    gsi2_pk,
    gsi2_sk,
    gsi3_pk,
    gsi3_sk,
    idemp_pk,
    to_ddb,
    transfer_pk,
    unit_pk,
)


class UnitConflictError(Exception):
    """Raised when one or more units cannot be atomically claimed."""

    def __init__(self, conflicted_unit_ids: list[str], fallback_candidates: list[dict[str, Any]]):
        self.conflicted_unit_ids = conflicted_unit_ids
        self.fallback_candidates = fallback_candidates
        super().__init__("One or more units were claimed by another blood bank.")


def _fetch_fallback_candidates(
    city: str,
    component: str,
    blood_group: str,
    exclude_bank_id: str,
    min_safe_expiry: int,
    limit: int = 5,
) -> list[dict[str, Any]]:
    """Query GSI1 for available units sorted ascending by expiry."""
    table = get_table()
    resp = table.query(
        IndexName="GSI1",
        KeyConditionExpression=Key("GSI1PK").eq(gsi1_pk(city, component, blood_group))
        & Key("GSI1SK").begins_with("AVAILABLE#"),
        Limit=25,
    )
    now = int(time.time())
    candidates: list[dict[str, Any]] = []
    for item in resp.get("Items", []):
        if item.get("bankId") == exclude_bank_id:
            continue
        expires_at = int(item.get("expiresAt", 0))
        if expires_at <= min_safe_expiry:
            continue
        hours_rem = round((expires_at - now) / 3600.0, 1)
        candidates.append(
            {
                "unitId": item["unitId"],
                "bankId": item["bankId"],
                "bankName": item.get("bankName", item["bankId"]),
                "component": item["component"],
                "bloodGroup": item["bloodGroup"],
                "hoursRemaining": hours_rem,
                "version": int(item.get("version", 1)),
            }
        )
        if len(candidates) >= limit:
            break
    return candidates


def claim_units_atomic(
    *,
    idempotency_key: str,
    recipient_bank_id: str,
    recipient_city: str,
    recipient_state: str,
    reason: str,
    units_to_claim: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Atomically claim 1..N units using DynamoDB TransactWriteItems.
    units_to_claim items must have: unitId, version.
    """
    if not units_to_claim:
        raise ValueError("At least one unit must be provided.")

    client = get_dynamodb_client()
    table_name = get_table_name()
    now = int(time.time())
    lease_expires_at = now + get_lease_duration_seconds()
    min_safe_expiry = now + get_clinical_buffer_seconds()

    # Fetch authoritative metadata for requested units so we know supplierBankId, expiresAt, etc.
    table = get_table()
    fetched_units: list[dict[str, Any]] = []
    for req in units_to_claim:
        resp = table.get_item(Key={"PK": unit_pk(req["unitId"]), "SK": "METADATA"})
        item = resp.get("Item")
        if not item:
            raise UnitConflictError([req["unitId"]], [])
        item["_expectedVersion"] = int(req["version"])
        fetched_units.append(item)

    first_unit = fetched_units[0]
    supplier_bank_id = first_unit["bankId"]
    if any(u["bankId"] != supplier_bank_id for u in fetched_units):
        raise ValueError("All units in a single transfer order must belong to the same supplier bank.")
    if supplier_bank_id == recipient_bank_id:
        raise ValueError("Cannot claim units from your own blood bank.")

    transfer_id = f"tr_{now}_{uuid.uuid4().hex[:8]}"
    inter_state_flag = first_unit.get("state", "").strip().lower() != recipient_state.strip().lower()

    idemp_item = {
        "PK": idemp_pk(idempotency_key),
        "SK": "LOCK",
        "transferId": transfer_id,
        "createdAt": now,
        "ttlEpoch": now + 86400,
    }

    transfer_item = {
        "PK": transfer_pk(transfer_id),
        "SK": "METADATA",
        "GSI2PK": gsi2_pk(supplier_bank_id),
        "GSI2SK": gsi2_sk("TRANSFER", "RESERVED", now),
        "transferId": transfer_id,
        "supplierBankId": supplier_bank_id,
        "supplierBankName": first_unit.get("bankName", supplier_bank_id),
        "recipientBankId": recipient_bank_id,
        "unitIds": [u["unitId"] for u in fetched_units],
        "component": first_unit["component"],
        "bloodGroup": first_unit["bloodGroup"],
        "status": "RESERVED",
        "reason": reason,
        "interStateFlag": inter_state_flag,
        "leaseExpiresAt": lease_expires_at,
        "createdAt": now,
    }

    incoming_pointer_item = {
        "PK": f"INCOMING#{transfer_id}",
        "SK": "REF",
        "GSI2PK": gsi2_pk(recipient_bank_id),
        "GSI2SK": gsi2_sk("INCOMING", "RESERVED", now),
        "transferId": transfer_id,
    }

    transact_items: list[dict[str, Any]] = [
        {
            "Put": {
                "TableName": table_name,
                "Item": to_ddb(idemp_item),
                "ConditionExpression": "attribute_not_exists(PK)",
            }
        },
        {
            "Put": {
                "TableName": table_name,
                "Item": to_ddb(transfer_item),
                "ConditionExpression": "attribute_not_exists(PK)",
            }
        },
        {
            "Put": {
                "TableName": table_name,
                "Item": to_ddb(incoming_pointer_item),
                "ConditionExpression": "attribute_not_exists(PK)",
            }
        },
    ]

    for u in fetched_units:
        exp_epoch = int(u["expiresAt"])
        transact_items.append(
            {
                "Update": {
                    "TableName": table_name,
                    "Key": to_ddb({"PK": unit_pk(u["unitId"]), "SK": "METADATA"}),
                    "ConditionExpression": (
                        "attribute_exists(PK) "
                        "AND #status = :AVAILABLE "
                        "AND expiresAt > :minSafeExpiry "
                        "AND #version = :expectedVersion"
                    ),
                    "UpdateExpression": (
                        "SET #status = :RESERVED, "
                        "#version = #version + :inc, "
                        "leaseExpiresAt = :leaseExp, "
                        "reservedByBankId = :recBank, "
                        "transferId = :trId, "
                        "GSI1SK = :gsi1sk, "
                        "GSI3PK = :gsi3pk, "
                        "GSI3SK = :gsi3sk"
                    ),
                    "ExpressionAttributeNames": {
                        "#status": "status",
                        "#version": "version",
                    },
                    "ExpressionAttributeValues": to_ddb(
                        {
                            ":AVAILABLE": "AVAILABLE",
                            ":RESERVED": "RESERVED",
                            ":minSafeExpiry": min_safe_expiry,
                            ":expectedVersion": u["_expectedVersion"],
                            ":inc": 1,
                            ":leaseExp": lease_expires_at,
                            ":recBank": recipient_bank_id,
                            ":trId": transfer_id,
                            ":gsi1sk": gsi1_sk("RESERVED", exp_epoch),
                            ":gsi3pk": gsi3_pk("RESERVED"),
                            ":gsi3sk": gsi3_sk(lease_expires_at, u["unitId"]),
                        }
                    ),
                }
            }
        )

    try:
        client.transact_write_items(
            ClientRequestToken=idempotency_key[:36],
            TransactItems=transact_items,
        )
        return {"transfer": transfer_item, "idempotentReplay": False}
    except ClientError as exc:
        error_code = exc.response.get("Error", {}).get("Code", "")
        if error_code == "IdempotentParameterMismatchException":
            existing_idemp = table.get_item(Key={"PK": idemp_pk(idempotency_key), "SK": "LOCK"}).get("Item")
            if existing_idemp:
                existing_tr = table.get_item(
                    Key={"PK": transfer_pk(existing_idemp["transferId"]), "SK": "METADATA"}
                ).get("Item")
                if existing_tr:
                    return {"transfer": existing_tr, "idempotentReplay": True}
            raise

        if error_code != "TransactionCanceledException":
            raise

        reasons = exc.response.get("CancellationReasons", [])
        # Index 0 is IDEMP# put: if it failed, this is an idempotent retry
        if reasons and reasons[0].get("Code") == "ConditionalCheckFailed":
            existing_idemp = table.get_item(Key={"PK": idemp_pk(idempotency_key), "SK": "LOCK"}).get("Item")
            if existing_idemp:
                existing_tr = table.get_item(
                    Key={"PK": transfer_pk(existing_idemp["transferId"]), "SK": "METADATA"}
                ).get("Item")
                if existing_tr:
                    return {"transfer": existing_tr, "idempotentReplay": True}

        contended_ids: list[str] = []
        for idx, reason_obj in enumerate(reasons[3:]):
            if reason_obj.get("Code") == "ConditionalCheckFailed":
                contended_ids.append(fetched_units[idx]["unitId"])
        if not contended_ids:
            contended_ids = [u["unitId"] for u in fetched_units]

        fallbacks = _fetch_fallback_candidates(
            city=recipient_city,
            component=first_unit["component"],
            blood_group=first_unit["bloodGroup"],
            exclude_bank_id=recipient_bank_id,
            min_safe_expiry=min_safe_expiry,
        )
        raise UnitConflictError(contended_ids, fallbacks) from exc


def cancel_transfer_atomic(transfer: dict[str, Any]) -> None:
    """Atomically release RESERVED units back to AVAILABLE and mark transfer CANCELLED."""
    client = get_dynamodb_client()
    table = get_table()
    table_name = get_table_name()
    now = int(time.time())

    transact_items: list[dict[str, Any]] = [
        {
            "Update": {
                "TableName": table_name,
                "Key": to_ddb({"PK": transfer_pk(transfer["transferId"]), "SK": "METADATA"}),
                "ConditionExpression": "#status = :RESERVED",
                "UpdateExpression": "SET #status = :CANCELLED, cancelledAt = :now, GSI2SK = :gsi2sk",
                "ExpressionAttributeNames": {"#status": "status"},
                "ExpressionAttributeValues": to_ddb(
                    {
                        ":RESERVED": "RESERVED",
                        ":CANCELLED": "CANCELLED",
                        ":now": now,
                        ":gsi2sk": gsi2_sk("TRANSFER", "CANCELLED", transfer.get("createdAt", now)),
                    }
                ),
            }
        }
    ]

    for uid in transfer.get("unitIds", []):
        unit_item = table.get_item(Key={"PK": unit_pk(uid), "SK": "METADATA"}).get("Item")
        if not unit_item:
            continue
        if unit_item.get("status") != "RESERVED" or unit_item.get("transferId") != transfer["transferId"]:
            continue
        exp_epoch = int(unit_item["expiresAt"])
        transact_items.append(
            {
                "Update": {
                    "TableName": table_name,
                    "Key": to_ddb({"PK": unit_pk(uid), "SK": "METADATA"}),
                    "ConditionExpression": "#status = :RESERVED AND transferId = :trId",
                    "UpdateExpression": (
                        "SET #status = :AVAILABLE, "
                        "#version = #version + :inc, "
                        "GSI1SK = :gsi1sk, "
                        "GSI3PK = :gsi3pk, "
                        "GSI3SK = :gsi3sk "
                        "REMOVE leaseExpiresAt, reservedByBankId, transferId"
                    ),
                    "ExpressionAttributeNames": {"#status": "status", "#version": "version"},
                    "ExpressionAttributeValues": to_ddb(
                        {
                            ":RESERVED": "RESERVED",
                            ":AVAILABLE": "AVAILABLE",
                            ":trId": transfer["transferId"],
                            ":inc": 1,
                            ":gsi1sk": gsi1_sk("AVAILABLE", exp_epoch),
                            ":gsi3pk": gsi3_pk("AVAILABLE"),
                            ":gsi3sk": gsi3_sk(exp_epoch, uid),
                        }
                    ),
                }
            }
        )

    client.transact_write_items(TransactItems=transact_items)
