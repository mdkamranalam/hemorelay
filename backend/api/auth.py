"""Cognito JWT claims extraction for API Gateway HTTP API v2 (with local dev fallback)."""

from __future__ import annotations

import os
from dataclasses import dataclass

from fastapi import HTTPException, Request, status


@dataclass(frozen=True)
class BankIdentity:
    bank_id: str
    city: str
    license_no: str
    email: str


def get_current_bank(request: Request) -> BankIdentity:
    """Extract authenticated blood bank claims from API Gateway JWT authorizer context."""
    aws_event = request.scope.get("aws.event") or {}
    claims = (
        aws_event.get("requestContext", {})
        .get("authorizer", {})
        .get("jwt", {})
        .get("claims")
    )

    if claims:
        bank_id = claims.get("custom:bankId") or claims.get("bankId")
        if not bank_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing custom:bankId claim.",
            )
        return BankIdentity(
            bank_id=str(bank_id),
            city=str(claims.get("custom:city") or claims.get("city") or "Pune"),
            license_no=str(claims.get("custom:licenseNo") or claims.get("licenseNo") or ""),
            email=str(claims.get("email") or ""),
        )

    # Local uvicorn / pytest development fallback (explicitly gated by ALLOW_DEV_AUTH=true)
    if os.environ.get("ALLOW_DEV_AUTH", "").lower() == "true":
        dev_bank = request.headers.get("X-Dev-Bank-Id")
        if dev_bank:
            return BankIdentity(
                bank_id=dev_bank,
                city=request.headers.get("X-Dev-City", "Pune"),
                license_no=request.headers.get("X-Dev-License-No", "MH-DEV-001"),
                email=request.headers.get("X-Dev-Email", "dev@hemorelay.local"),
            )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing or invalid authentication token.",
    )
