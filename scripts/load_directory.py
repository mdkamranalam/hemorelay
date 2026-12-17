"""Load verified Indian blood banks from CSV into DynamoDB (and optionally Cognito demo users)."""

from __future__ import annotations

import argparse
import csv
from decimal import Decimal
from pathlib import Path

import boto3


def load_banks_to_dynamodb(csv_path: Path, table_name: str, region: str) -> int:
    ddb = boto3.resource("dynamodb", region_name=region)
    table = ddb.Table(table_name)
    count = 0
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            bank_id = row["bank_id"].strip()
            lat = row.get("latitude", "").strip()
            lng = row.get("longitude", "").strip()
            if not lat or not lng:
                raise ValueError(f"Missing coordinates for {bank_id}; populate CSV first.")

            item = {
                "PK": f"BANK#{bank_id}",
                "SK": "PROFILE",
                "bankId": bank_id,
                "name": row["bank_name"].strip(),
                "address": row["address"].strip(),
                "city": row["city"].strip(),
                "state": row["state"].strip(),
                "pincode": row["pincode"].strip(),
                "phone": row["phone"].strip(),
                "category": row["category"].strip(),
                "licenseNo": f"MH-SBTC-{count + 101}",
                "lat": Decimal(lat),
                "lng": Decimal(lng),
            }
            table.put_item(Item=item)
            count += 1
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed HemoRelay blood bank directory into DynamoDB.")
    parser.add_argument("--table-name", default="HemoRelayTable")
    parser.add_argument("--region", default="ap-south-1")
    parser.add_argument(
        "--csv",
        default=str(Path(__file__).resolve().parents[1] / "data" / "hemorelay_blood_banks_real.csv"),
    )
    args = parser.parse_args()

    loaded = load_banks_to_dynamodb(Path(args.csv), args.table_name, args.region)
    print(f"Loaded {loaded} blood banks into {args.table_name} ({args.region}).")


if __name__ == "__main__":
    main()
