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


def create_demo_cognito_users(user_pool_id: str, region: str, password: str = "HemoRelay@2026") -> int:
    """Create 3 verified demo blood-bank operator accounts in Cognito."""
    cognito = boto3.client("cognito-idp", region_name=region)
    demo_users = [
        ("sassoon@hemorelay.in", "bank_sassoon_pune", "Pune", "MH-SBTC-102"),
        ("jankalyan@hemorelay.in", "bank_jankalyan_pune", "Pune", "MH-SBTC-101"),
        ("kem@hemorelay.in", "bank_kem_parel_mumbai", "Mumbai", "MH-SBTC-104"),
    ]
    created = 0
    for email, bank_id, city, license_no in demo_users:
        try:
            cognito.admin_create_user(
                UserPoolId=user_pool_id,
                Username=email,
                UserAttributes=[
                    {"Name": "email", "Value": email},
                    {"Name": "email_verified", "Value": "true"},
                    {"Name": "custom:bankId", "Value": bank_id},
                    {"Name": "custom:city", "Value": city},
                    {"Name": "custom:licenseNo", "Value": license_no},
                ],
                MessageAction="SUPPRESS",
            )
            cognito.admin_set_user_password(
                UserPoolId=user_pool_id,
                Username=email,
                Password=password,
                Permanent=True,
            )
            created += 1
        except cognito.exceptions.UsernameExistsException:
            pass
    return created


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed HemoRelay blood bank directory into DynamoDB.")
    parser.add_argument("--table-name", default="HemoRelayTable")
    parser.add_argument("--region", default="ap-south-1")
    parser.add_argument("--user-pool-id", default="", help="Optional Cognito User Pool ID to create 3 demo users.")
    parser.add_argument(
        "--csv",
        default=str(Path(__file__).resolve().parents[1] / "data" / "hemorelay_blood_banks_real.csv"),
    )
    args = parser.parse_args()

    loaded = load_banks_to_dynamodb(Path(args.csv), args.table_name, args.region)
    print(f"Loaded {loaded} blood banks into {args.table_name} ({args.region}).")

    if args.user_pool_id:
        users = create_demo_cognito_users(args.user_pool_id, args.region)
        print(f"Provisioned {users} Cognito demo accounts (password: HemoRelay@2026).")


if __name__ == "__main__":
    main()
