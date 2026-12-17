"""Clinical component rules & ABO/Rh compatibility matrix loaded from CSV."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Optional

VALID_BLOOD_GROUPS = frozenset({"O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"})

_COMPONENT_GROUP_MAP = {
    "RDP": "PLATELET",
    "SDP": "PLATELET",
    "PRBC_CPDA1": "PRBC",
    "PRBC_SAGM": "PRBC",
    "FFP_FROZEN": "FFP",
    "FFP_THAWED": "FFP",
}


@dataclass(frozen=True)
class ComponentRule:
    component_code: str
    component_name: str
    shelf_life_hours: int
    storage_temp_min_c: float
    storage_temp_max_c: float
    transport_temp_min_c: float
    transport_temp_max_c: float
    requires_agitation: bool
    escalation_tier_1_hours: int
    escalation_tier_2_hours: int
    escalation_tier_3_hours: int
    standard_source: str


@dataclass(frozen=True)
class CompatibilityMatch:
    component_group: str
    recipient_blood_group: str
    donor_blood_group: str
    match_type: str
    compatibility_score: float
    clinical_warning: Optional[str]


def _resolve_data_dir() -> Path:
    """Locate the CSV data directory inside backend/data or repository root data/."""
    backend_data = Path(__file__).resolve().parents[2] / "data"
    if backend_data.is_dir():
        return backend_data
    repo_data = Path(__file__).resolve().parents[3] / "data"
    if repo_data.is_dir():
        return repo_data
    raise FileNotFoundError("Could not locate HemoRelay CSV data directory.")


@lru_cache(maxsize=1)
def load_component_rules() -> dict[str, ComponentRule]:
    """Load WHO/NBTC/ISBT component shelf-life and cold-chain rules."""
    path = _resolve_data_dir() / "hemorelay_clinical_component_rules.csv"
    rules: dict[str, ComponentRule] = {}
    with path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            code = row["component_code"].strip()
            rules[code] = ComponentRule(
                component_code=code,
                component_name=row["component_name"].strip(),
                shelf_life_hours=int(row["shelf_life_hours"]),
                storage_temp_min_c=float(row["storage_temp_min_c"]),
                storage_temp_max_c=float(row["storage_temp_max_c"]),
                transport_temp_min_c=float(row["transport_temp_min_c"]),
                transport_temp_max_c=float(row["transport_temp_max_c"]),
                requires_agitation=row["requires_agitation"].strip().lower() == "true",
                escalation_tier_1_hours=int(row["escalation_tier_1_hours"]),
                escalation_tier_2_hours=int(row["escalation_tier_2_hours"]),
                escalation_tier_3_hours=int(row["escalation_tier_3_hours"]),
                standard_source=row["standard_source"].strip(),
            )
    return rules


@lru_cache(maxsize=1)
def load_compatibility_matrix() -> dict[tuple[str, str, str], CompatibilityMatch]:
    """Load the 99-row immunohematology ABO/Rh compatibility matrix."""
    path = _resolve_data_dir() / "hemorelay_abo_rh_compatibility.csv"
    matrix: dict[tuple[str, str, str], CompatibilityMatch] = {}
    with path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            group = row["component_group"].strip()
            recipient = row["recipient_blood_group"].strip()
            donor = row["donor_blood_group"].strip()
            warning_raw = (row.get("clinical_warning") or "").strip()
            matrix[(group, recipient, donor)] = CompatibilityMatch(
                component_group=group,
                recipient_blood_group=recipient,
                donor_blood_group=donor,
                match_type=row["match_type"].strip(),
                compatibility_score=float(row["compatibility_score"]),
                clinical_warning=warning_raw or None,
            )
    return matrix


def get_component_group(component_code: str) -> str:
    """Map a specific component code (e.g. RDP, PRBC_SAGM) to its compatibility group."""
    group = _COMPONENT_GROUP_MAP.get(component_code)
    if not group:
        raise ValueError(f"Unsupported component code: {component_code}")
    return group


def get_component_rule(component_code: str) -> ComponentRule:
    """Return clinical rules for a component code or raise ValueError."""
    rules = load_component_rules()
    if component_code not in rules:
        raise ValueError(f"Unsupported component code: {component_code}")
    return rules[component_code]


def validate_transport_temp(component_code: str, temp_c: float) -> tuple[bool, str]:
    """Validate dispatch or arrival temperature against clinical transport bounds."""
    rule = get_component_rule(component_code)
    if rule.transport_temp_min_c <= temp_c <= rule.transport_temp_max_c:
        return True, (
            f"{component_code} temperature {temp_c}°C is within valid transport range "
            f"[{rule.transport_temp_min_c}°C, {rule.transport_temp_max_c}°C]."
        )
    return False, (
        f"COLD_CHAIN_VIOLATION: {component_code} transport temperature {temp_c}°C is outside "
        f"valid range [{rule.transport_temp_min_c}°C, {rule.transport_temp_max_c}°C]."
    )


def get_compatibility(
    component_code: str,
    recipient_blood_group: str,
    donor_blood_group: str,
) -> Optional[CompatibilityMatch]:
    """Return CompatibilityMatch if donor is compatible with recipient, else None."""
    if recipient_blood_group not in VALID_BLOOD_GROUPS or donor_blood_group not in VALID_BLOOD_GROUPS:
        return None
    group = get_component_group(component_code)
    return load_compatibility_matrix().get((group, recipient_blood_group, donor_blood_group))


def get_compatible_donor_groups(
    component_code: str,
    recipient_blood_group: str,
    include_compatible: bool = True,
) -> list[CompatibilityMatch]:
    """Return all compatible donor blood groups for a recipient, sorted by score descending."""
    if recipient_blood_group not in VALID_BLOOD_GROUPS:
        raise ValueError(f"Invalid blood group: {recipient_blood_group}")
    group = get_component_group(component_code)
    matrix = load_compatibility_matrix()

    matches = [
        m
        for (g, r, _d), m in matrix.items()
        if g == group and r == recipient_blood_group and (include_compatible or m.match_type == "EXACT")
    ]
    matches.sort(key=lambda m: (-m.compatibility_score, m.donor_blood_group))
    return matches
