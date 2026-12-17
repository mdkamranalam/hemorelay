"""Tests for component-aware ABO/Rh immunohematology compatibility rules."""

from api.services.compatibility import (
    VALID_BLOOD_GROUPS,
    get_compatibility,
    get_compatible_donor_groups,
)


def test_o_negative_is_universal_prbc_donor():
    for recipient in VALID_BLOOD_GROUPS:
        match = get_compatibility("PRBC_SAGM", recipient, "O-")
        assert match is not None, f"O- PRBC must be compatible with {recipient}"
        if recipient == "O-":
            assert match.match_type == "EXACT"
            assert match.compatibility_score == 1.0
        else:
            assert match.match_type == "COMPATIBLE"
            assert match.compatibility_score == 0.75


def test_ab_is_universal_plasma_and_platelet_donor():
    for component in ("RDP", "SDP", "FFP_FROZEN", "FFP_THAWED"):
        for recipient in VALID_BLOOD_GROUPS:
            match_ab_neg = get_compatibility(component, recipient, "AB-")
            assert match_ab_neg is not None, f"AB- {component} must be compatible with {recipient}"

            match_ab_pos = get_compatibility(component, recipient, "AB+")
            assert match_ab_pos is not None, f"AB+ {component} must be compatible with {recipient}"


def test_o_plasma_is_restricted_to_o_recipients():
    assert get_compatibility("FFP_FROZEN", "O+", "O+") is not None
    assert get_compatibility("FFP_FROZEN", "O-", "O-") is not None
    for non_o in ("A+", "A-", "B+", "B-", "AB+", "AB-"):
        assert get_compatibility("FFP_FROZEN", non_o, "O+") is None
        assert get_compatibility("FFP_FROZEN", non_o, "O-") is None


def test_rh_plus_platelet_to_rh_minus_recipient_emits_prophylaxis_flag():
    for recipient in ("O-", "A-", "B-", "AB-"):
        for donor in ("O+", "A+", "B+", "AB+"):
            match = get_compatibility("RDP", recipient, donor)
            if match is not None:
                assert match.match_type == "COMPATIBLE_RH_MISMATCH"
                assert match.compatibility_score == 0.55
                assert match.clinical_warning is not None
                assert "RH_PROPHYLAXIS_FLAG" in match.clinical_warning


def test_exact_only_filter_returns_single_match():
    matches = get_compatible_donor_groups("PRBC_CPDA1", "AB+", include_compatible=False)
    assert len(matches) == 1
    assert matches[0].donor_blood_group == "AB+"
    assert matches[0].match_type == "EXACT"
