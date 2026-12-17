"""Haversine road-adjusted transit ETA, clinical safety cutoff, and FEFO scoring."""

from __future__ import annotations

import math
from typing import Optional

EARTH_RADIUS_KM = 6371.0
ROAD_CIRCUITY_FACTOR = 1.35
AVG_URBAN_SPEED_KMH = 25.0
HANDLING_BUFFER_MINS = 10


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance in kilometers between two WGS84 coordinates."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    return 2.0 * EARTH_RADIUS_KM * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def compute_transit_minutes(lat1: float, lng1: float, lat2: float, lng2: float) -> tuple[float, int]:
    """Return (road_distance_km, estimated_transit_minutes) using 1.35x circuity and 25 km/h."""
    straight_km = haversine_km(lat1, lng1, lat2, lng2)
    road_km = round(ROAD_CIRCUITY_FACTOR * straight_km, 2)
    transit_mins = math.ceil((road_km / AVG_URBAN_SPEED_KMH) * 60.0) + HANDLING_BUFFER_MINS
    return road_km, transit_mins


def default_max_transit_minutes(component_code: str) -> int:
    """Platelets cap at 180 min to limit agitation pause; PRBC/FFP cap at 240 min."""
    if component_code in {"RDP", "SDP"}:
        return 180
    return 240


def is_unit_clinically_safe(
    expires_at_epoch: int,
    now_epoch: int,
    transit_minutes: int,
    max_transit_minutes: int,
    buffer_seconds: int = 7200,
) -> tuple[bool, Optional[str]]:
    """Enforce transit cap and mandatory 2-hour cross-match & transfusion prep buffer."""
    if transit_minutes > max_transit_minutes:
        return False, "TRANSIT_EXCEEDS_MAX"

    min_safe_expiry = now_epoch + (transit_minutes * 60) + buffer_seconds
    if expires_at_epoch <= min_safe_expiry:
        return False, "UNSAFE_EXPIRY_MARGIN"

    return True, None


def compute_fefo_score(
    hours_remaining: float,
    transit_minutes: int,
    max_transit_minutes: int,
    compat_score: float,
    component_code: str,
) -> tuple[float, dict[str, float]]:
    """Compute weighted FEFO utility score S(u) in [0, 100] and component breakdown."""
    if component_code in {"RDP", "SDP"}:
        tau = 18.0
    elif component_code == "FFP_THAWED":
        tau = 12.0
    else:
        tau = 72.0

    net_rem_hrs = max(0.0, hours_remaining - (transit_minutes / 60.0) - 2.0)
    u_expiry = min(1.0, max(0.0, math.exp(-net_rem_hrs / tau)))
    u_transit = max(0.0, 1.0 - (transit_minutes / max_transit_minutes)) if max_transit_minutes > 0 else 0.0
    u_compat = min(1.0, max(0.0, compat_score))

    score = 100.0 * (0.50 * u_expiry + 0.30 * u_transit + 0.20 * u_compat)
    breakdown = {
        "expiry": round(u_expiry, 2),
        "transit": round(u_transit, 2),
        "compat": round(u_compat, 2),
    }
    return round(score, 1), breakdown
