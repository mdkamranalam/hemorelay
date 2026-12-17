"""DynamoDB single-table key builders, serialization helpers, and AWS client accessors."""

from __future__ import annotations

import os
from functools import lru_cache
from typing import Any

import boto3
from boto3.dynamodb.types import TypeDeserializer, TypeSerializer

_serializer = TypeSerializer()
_deserializer = TypeDeserializer()


def get_table_name() -> str:
    return os.environ.get("TABLE_NAME", "HemoRelayTable")


def get_audit_bucket_name() -> str:
    return os.environ.get("AUDIT_BUCKET_NAME", "")


def get_expiry_sns_topic_arn() -> str:
    return os.environ.get("EXPIRY_SNS_TOPIC_ARN", "")


def get_lease_duration_seconds() -> int:
    return int(os.environ.get("LEASE_DURATION_SECONDS", "900"))


def get_clinical_buffer_seconds() -> int:
    return int(os.environ.get("CLINICAL_BUFFER_SECONDS", "7200"))


def get_aws_region() -> str:
    return os.environ.get("AWS_REGION", os.environ.get("AWS_DEFAULT_REGION", "ap-south-1"))


@lru_cache(maxsize=1)
def get_dynamodb_client():
    return boto3.client("dynamodb", region_name=get_aws_region())


@lru_cache(maxsize=1)
def get_dynamodb_resource():
    return boto3.resource("dynamodb", region_name=get_aws_region())


def get_table():
    return get_dynamodb_resource().Table(get_table_name())


@lru_cache(maxsize=1)
def get_s3_client():
    return boto3.client("s3", region_name=get_aws_region())


@lru_cache(maxsize=1)
def get_sns_client():
    return boto3.client("sns", region_name=get_aws_region())


def normalize_metro_city(city: str) -> str:
    """Normalize satellite municipalities into metro search regions for GSI1."""
    cleaned = city.strip()
    lowered = cleaned.lower()
    if lowered in {"pune", "pimpri-chinchwad", "pimpri chinchwad"}:
        return "Pune"
    if lowered in {"mumbai", "navi mumbai", "thane"}:
        return "Mumbai"
    return cleaned


# --- Primary Keys ---

def bank_pk(bank_id: str) -> str:
    return f"BANK#{bank_id}"


def unit_pk(unit_id: str) -> str:
    return f"UNIT#{unit_id}"


def transfer_pk(transfer_id: str) -> str:
    return f"TRANSFER#{transfer_id}"


def idemp_pk(client_key: str) -> str:
    return f"IDEMP#{client_key}"


# --- GSI1: MatchIndex (STOCK#<metroCity>#<component>#<bloodGroup> / <status>#<expiresAtEpoch>) ---

def gsi1_pk(city: str, component: str, blood_group: str) -> str:
    return f"STOCK#{normalize_metro_city(city)}#{component}#{blood_group}"


def gsi1_sk(status: str, expires_at_epoch: int) -> str:
    return f"{status}#{expires_at_epoch:012d}"


# --- GSI2: BankIndex (BANK#<bankId> / <entityType>#<status>#<timestamp>) ---

def gsi2_pk(bank_id: str) -> str:
    return f"BANK#{bank_id}"


def gsi2_sk(entity_type: str, status: str, timestamp: int | str) -> str:
    return f"{entity_type}#{status}#{timestamp}"


# --- GSI3: ExpiryIndex (ACTIVE_STATUS#<status> / <epoch>#<unitId>) ---

def gsi3_pk(status: str) -> str:
    return f"ACTIVE_STATUS#{status}"


def gsi3_sk(epoch: int, unit_id: str) -> str:
    return f"{epoch:012d}#{unit_id}"


# --- Low-level TypeSerializer / TypeDeserializer ---

def to_ddb(item: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """Serialize a Python dict into DynamoDB low-level AttributeValue format."""
    return {k: _serializer.serialize(v) for k, v in item.items() if v is not None}


def from_ddb(item: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Deserialize a DynamoDB low-level AttributeValue dict into Python types."""
    return {k: _deserializer.deserialize(v) for k, v in item.items()}
