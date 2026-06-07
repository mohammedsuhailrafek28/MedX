from __future__ import annotations

from backend.app.tests.conftest import client


def test_list_artifacts_returns_research_boundaries() -> None:
    response = client.get("/api/artifacts")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 4
    assert body[0]["source"] == "FedMed"
    assert "not clinical validation" in body[0]["claimStatus"]


def test_get_artifact_by_slug() -> None:
    response = client.get("/api/artifacts/calibration-analysis")

    assert response.status_code == 200
    assert response.json()["title"] == "Calibration analysis"


def test_get_artifact_missing_slug_returns_404() -> None:
    response = client.get("/api/artifacts/not-real")

    assert response.status_code == 404
    assert response.json()["detail"] == "Artifact not found"
