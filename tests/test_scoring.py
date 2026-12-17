"""Tests for Haversine transit ETA, clinical safety cutoff, and FEFO scoring."""

from api.services.scoring import (
    compute_fefo_score,
    compute_transit_minutes,
    default_max_transit_minutes,
    is_unit_clinically_safe,
)


def test_8h_platelet_outranks_96h_platelet():
    score_8h, _ = compute_fefo_score(
        hours_remaining=8.0,
        transit_minutes=22,
        max_transit_minutes=180,
        compat_score=1.0,
        component_code="RDP",
    )
    score_96h, _ = compute_fefo_score(
        hours_remaining=96.0,
        transit_minutes=22,
        max_transit_minutes=180,
        compat_score=1.0,
        component_code="RDP",
    )
    assert score_8h > score_96h


def test_unsafe_expiry_margin_strictly_rejected():
    now = 1_700_000_000
    transit_mins = 30  # 1800s
    # 2h buffer = 7200s -> total required = 9000s; 8900s must fail
    safe, reason = is_unit_clinically_safe(
        expires_at_epoch=now + 8900,
        now_epoch=now,
        transit_minutes=transit_mins,
        max_transit_minutes=180,
        buffer_seconds=7200,
    )
    assert safe is False
    assert reason == "UNSAFE_EXPIRY_MARGIN"

    # 9500s > 9000s must pass
    safe_ok, reason_ok = is_unit_clinically_safe(
        expires_at_epoch=now + 9500,
        now_epoch=now,
        transit_minutes=transit_mins,
        max_transit_minutes=180,
        buffer_seconds=7200,
    )
    assert safe_ok is True
    assert reason_ok is None


def test_transit_exceeding_max_rejected():
    now = 1_700_000_000
    safe, reason = is_unit_clinically_safe(
        expires_at_epoch=now + 86400,
        now_epoch=now,
        transit_minutes=195,
        max_transit_minutes=default_max_transit_minutes("RDP"),
        buffer_seconds=7200,
    )
    assert safe is False
    assert reason == "TRANSIT_EXCEEDS_MAX"


def test_pune_haversine_transit_estimate_reasonable():
    # Sassoon Pune (18.52571, 73.87194) to Jankalyan Pune (18.500919, 73.857533)
    road_km, mins = compute_transit_minutes(18.52571, 73.87194, 18.500919, 73.857533)
    assert 3.0 <= road_km <= 6.0
    assert 15 <= mins <= 30
