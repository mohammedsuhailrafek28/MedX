from __future__ import annotations

from backend.app.tests.conftest import client


def test_health_endpoint_reports_platform_boundary() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "medx-platform-api"
    assert "no clinical prediction" in body["claimBoundary"]
