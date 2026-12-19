"""EventBridge 15-minute Watchdog Lambda: reclaims lapsed leases, marks expired units, sends <12h SNS alerts."""

from __future__ import annotations

import json
import time
from typing import Any

from boto3.dynamodb.conditions import Key

from api.services.db import (
    get_expiry_sns_topic_arn,
    get_sns_client,
    get_table,
    gsi1_sk,
    gsi2_sk,
    gsi3_pk,
    gsi3_sk,
    transfer_pk,
    unit_pk,
)


def run_watchdog_sweep(now_epoch: int | None = None) -> dict[str, Any]:
    """Execute one full Watchdog sweep over GSI3."""
    now = now_epoch or int(time.time())
    table = get_table()
    sns_arn = get_expiry_sns_topic_arn()

    reclaimed_leases = 0
    marked_expired = 0
    alerts_sent = 0

    # 1. Reclaim lapsed 15-min RESERVED leases (GSI3SK holds <leaseExpiresAt>#<unitId>)
    lapsed_resp = table.query(
        IndexName="GSI3",
        KeyConditionExpression=Key("GSI3PK").eq(gsi3_pk("RESERVED"))
        & Key("GSI3SK").lt(f"{now:012d}~"),
    )
    for item in lapsed_resp.get("Items", []):
        lease_exp = int(item.get("leaseExpiresAt", 0))
        if lease_exp <= now:
            exp_epoch = int(item["expiresAt"])
            uid = item["unitId"]
            table.update_item(
                Key={"PK": unit_pk(uid), "SK": "METADATA"},
                ConditionExpression="#status = :reserved",
                UpdateExpression=(
                    "SET #status = :available, #version = #version + :inc, "
                    "GSI1SK = :gsi1sk, GSI3PK = :gsi3pk, GSI3SK = :gsi3sk "
                    "REMOVE leaseExpiresAt, reservedByBankId, transferId"
                ),
                ExpressionAttributeNames={"#status": "status", "#version": "version"},
                ExpressionAttributeValues={
                    ":reserved": "RESERVED",
                    ":available": "AVAILABLE",
                    ":inc": 1,
                    ":gsi1sk": gsi1_sk("AVAILABLE", exp_epoch),
                    ":gsi3pk": gsi3_pk("AVAILABLE"),
                    ":gsi3sk": gsi3_sk(exp_epoch, uid),
                },
            )
            reclaimed_leases += 1
            tr_id = item.get("transferId")
            if tr_id:
                tr = table.get_item(Key={"PK": transfer_pk(tr_id), "SK": "METADATA"}).get("Item")
                if tr and tr.get("status") == "RESERVED":
                    table.update_item(
                        Key={"PK": transfer_pk(tr_id), "SK": "METADATA"},
                        ConditionExpression="#status = :reserved",
                        UpdateExpression="SET #status = :expired, GSI2SK = :gsi2sk",
                        ExpressionAttributeNames={"#status": "status"},
                        ExpressionAttributeValues={
                            ":reserved": "RESERVED",
                            ":expired": "EXPIRED",
                            ":gsi2sk": gsi2_sk("TRANSFER", "EXPIRED", tr.get("createdAt", now)),
                        },
                    )

    # 2. Mark expired AVAILABLE units as EXPIRED
    expired_resp = table.query(
        IndexName="GSI3",
        KeyConditionExpression=Key("GSI3PK").eq(gsi3_pk("AVAILABLE"))
        & Key("GSI3SK").lt(f"{now:012d}~"),
    )
    for item in expired_resp.get("Items", []):
        exp_epoch = int(item["expiresAt"])
        if exp_epoch <= now:
            uid = item["unitId"]
            table.update_item(
                Key={"PK": unit_pk(uid), "SK": "METADATA"},
                ConditionExpression="#status = :available",
                UpdateExpression="SET #status = :expired, GSI1SK = :gsi1sk, GSI3PK = :gsi3pk",
                ExpressionAttributeNames={"#status": "status"},
                ExpressionAttributeValues={
                    ":available": "AVAILABLE",
                    ":expired": "EXPIRED",
                    ":gsi1sk": gsi1_sk("EXPIRED", exp_epoch),
                    ":gsi3pk": gsi3_pk("EXPIRED"),
                },
            )
            marked_expired += 1

    # 3. Broadcast SNS rescue alerts for AVAILABLE units expiring within 12 hours
    horizon_12h = now + 43200
    imminent_resp = table.query(
        IndexName="GSI3",
        KeyConditionExpression=Key("GSI3PK").eq(gsi3_pk("AVAILABLE"))
        & Key("GSI3SK").between(f"{now:012d}", f"{horizon_12h:012d}~"),
    )
    for item in imminent_resp.get("Items", []):
        if item.get("alertSent12h") is True:
            continue
        uid = item["unitId"]
        hours_left = round((int(item["expiresAt"]) - now) / 3600.0, 1)
        if sns_arn:
            sns = get_sns_client()
            sns.publish(
                TopicArn=sns_arn,
                Subject=f"[HemoRelay URGENT <12h] {item['bloodGroup']} {item['component']} expiring in {hours_left}h",
                Message=json.dumps(
                    {
                        "alertType": "EXPIRY_RESCUE_12H",
                        "unitId": uid,
                        "bankId": item["bankId"],
                        "bankName": item.get("bankName", item["bankId"]),
                        "city": item.get("city"),
                        "component": item["component"],
                        "bloodGroup": item["bloodGroup"],
                        "hoursRemaining": hours_left,
                    },
                    indent=2,
                ),
            )
        table.update_item(
            Key={"PK": unit_pk(uid), "SK": "METADATA"},
            UpdateExpression="SET alertSent12h = :true",
            ExpressionAttributeValues={":true": True},
        )
        alerts_sent += 1

    return {
        "timestamp": now,
        "reclaimedLeases": reclaimed_leases,
        "markedExpired": marked_expired,
        "alertsSent12h": alerts_sent,
    }


def lambda_handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    """AWS Lambda entrypoint for EventBridge schedule."""
    summary = run_watchdog_sweep()
    return {"statusCode": 200, "body": json.dumps(summary)}
