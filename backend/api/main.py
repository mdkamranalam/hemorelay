"""FastAPI application entrypoint + Mangum ASGI adapter for AWS Lambda."""

from __future__ import annotations

import time

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

try:
    from mangum import Mangum
except ImportError:  # Allow local unit tests without mangum installed
    Mangum = None

from .auth import BankIdentity, get_current_bank
from .routes import inventory, match, transfers
from .services.db import get_table_name
from watchdog.handler import run_watchdog_sweep

app = FastAPI(
    title="HemoRelay API",
    version="1.0.0",
    description="Inter-Blood-Bank Inventory Matching, Expiry-First Rescue & Atomic Transfer Platform",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Dev-Bank-Id", "X-Dev-City"],
)

@app.middleware("http")
async def strip_v1_stage_prefix(request, call_next):
    if request.scope["path"].startswith("/v1"):
        request.scope["path"] = request.scope["path"][3:] or "/"
    return await call_next(request)

app.include_router(inventory.router)
app.include_router(match.router)
app.include_router(transfers.router)


@app.get("/health")
def health_check():
    """Unauthenticated health check verifying service & configuration."""
    return {
        "status": "ok",
        "service": "hemorelay-api",
        "tableName": get_table_name(),
        "timestamp": int(time.time()),
    }


@app.post("/demo/trigger-watchdog")
def trigger_watchdog(_bank: BankIdentity = Depends(get_current_bank)):
    """Execute Watchdog sweep on demand for live demo verification."""
    return run_watchdog_sweep()


handler = Mangum(app, lifespan="off", api_gateway_base_path="/v1") if Mangum else None
