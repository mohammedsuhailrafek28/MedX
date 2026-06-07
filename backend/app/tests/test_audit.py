from __future__ import annotations

from backend.app.tests.conftest import client


def test_audit_log_returns_demo_boundary_events() -> None:
    response = client.get("/api/audit-log")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 3
    assert body[0]["actor"] == "MedX demo system"
    assert "Simulated product data" in body[0]["claimBoundary"]


def test_mission_control_summary_matches_demo_data() -> None:
    response = client.get("/api/mission-control/summary")

    assert response.status_code == 200
    body = response.json()
    assert body["activeInstitutions"] == 12
    assert body["collaborativeWorkspaces"] == 4
    assert body["sharedModels"] == 4
    assert body["evidenceReports"] == 22
    assert body["modelsUnderMonitoring"] == 4
    assert "Research prototype only" in body["claimBoundary"]
