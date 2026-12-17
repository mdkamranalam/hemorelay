"""Tests for cold-chain transport temperature guardrails and API 400 enforcement."""

from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from api.main import app
from api.services.compatibility import validate_transport_temp


def test_cold_chain_temp_validation_rules():
    ok_rdp, _ = validate_transport_temp("RDP", 22.0)
    assert ok_rdp is True

    bad_rdp, msg_rdp = validate_transport_temp("RDP", 4.0)
    assert bad_rdp is False
    assert "COLD_CHAIN_VIOLATION" in msg_rdp

    ok_prbc, _ = validate_transport_temp("PRBC_SAGM", 5.0)
    assert ok_prbc is True

    bad_prbc, msg_prbc = validate_transport_temp("PRBC_SAGM", 22.0)
    assert bad_prbc is False
    assert "COLD_CHAIN_VIOLATION" in msg_prbc


def test_dispatch_endpoint_blocks_invalid_temperature(monkeypatch):
    monkeypatch.setenv("ALLOW_DEV_AUTH", "true")

    transfers = {
        "TRANSFER#tr_rdp": {
            "transferId": "tr_rdp",
            "supplierBankId": "bank_jankalyan_pune",
            "recipientBankId": "bank_sassoon_pune",
            "component": "RDP",
            "status": "RESERVED",
            "unitIds": ["u_1"],
            "createdAt": 1_700_000_000,
        },
        "TRANSFER#tr_prbc": {
            "transferId": "tr_prbc",
            "supplierBankId": "bank_jankalyan_pune",
            "recipientBankId": "bank_sassoon_pune",
            "component": "PRBC_SAGM",
            "status": "RESERVED",
            "unitIds": ["u_2"],
            "createdAt": 1_700_000_000,
        },
        "UNIT#u_1": {"unitId": "u_1", "expiresAt": 1_700_100_000},
        "UNIT#u_2": {"unitId": "u_2", "expiresAt": 1_700_500_000},
    }

    mock_table = MagicMock()
    mock_table.get_item.side_effect = lambda Key: {"Item": transfers.get(Key["PK"])}

    with patch("api.routes.transfers.get_table", return_value=mock_table):
        client = TestClient(app)
        headers = {"X-Dev-Bank-Id": "bank_jankalyan_pune", "X-Dev-City": "Pune"}

        # 4.0C for RDP platelets must return 400 Bad Request
        resp_bad_rdp = client.post("/transfers/tr_rdp/dispatch", json={"dispatchTempC": 4.0}, headers=headers)
        assert resp_bad_rdp.status_code == 400
        assert "COLD_CHAIN_VIOLATION" in resp_bad_rdp.json()["detail"]

        # 22.0C for RDP platelets must succeed (200 OK)
        resp_ok_rdp = client.post("/transfers/tr_rdp/dispatch", json={"dispatchTempC": 22.0}, headers=headers)
        assert resp_ok_rdp.status_code == 200
        assert resp_ok_rdp.json()["status"] == "IN_TRANSIT"

        # 22.0C for PRBC_SAGM must return 400 Bad Request
        resp_bad_prbc = client.post("/transfers/tr_prbc/dispatch", json={"dispatchTempC": 22.0}, headers=headers)
        assert resp_bad_prbc.status_code == 400
        assert "COLD_CHAIN_VIOLATION" in resp_bad_prbc.json()["detail"]

        # 5.0C for PRBC_SAGM must succeed (200 OK)
        resp_ok_prbc = client.post("/transfers/tr_prbc/dispatch", json={"dispatchTempC": 5.0}, headers=headers)
        assert resp_ok_prbc.status_code == 200
        assert resp_ok_prbc.json()["status"] == "IN_TRANSIT"
