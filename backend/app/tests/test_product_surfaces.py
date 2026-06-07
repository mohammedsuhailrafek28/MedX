from __future__ import annotations

from backend.app.tests.conftest import client


def test_collaborations_endpoint_returns_valid_data() -> None:
    response = client.get("/api/collaborations")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 3
    assert body[0]["name"] == "Shared chest imaging study"


def test_network_endpoint_returns_global_model() -> None:
    response = client.get("/api/collaborations/network")

    assert response.status_code == 200
    body = response.json()
    assert body["globalModel"]["privacy"] == "High"
    assert len(body["metrics"]) == 6


def test_privacy_center_endpoint_returns_boundaries() -> None:
    response = client.get("/api/privacy-center")

    assert response.status_code == 200
    body = response.json()
    assert body["overview"][1]["value"] == "None"
    assert "Not diagnostic software" in body["claimBoundaries"]


def test_evidence_endpoint_returns_research_boundary() -> None:
    response = client.get("/api/evidence")

    assert response.status_code == 200
    body = response.json()
    assert body["cards"][0]["label"] == "Evidence completion"
    assert "not clinical validation" in body["claimBoundary"]


def test_claims_endpoint_returns_non_claims() -> None:
    response = client.get("/api/claims")

    assert response.status_code == 200
    body = response.json()
    assert "MedX is not diagnostic software." in body["nonClaims"]
    assert body["boundaries"][0]["title"] == "Clinical boundaries"


def test_model_health_endpoint_returns_surface_for_valid_model() -> None:
    response = client.get("/api/model-health/pneumonia-detection-v1-4")

    assert response.status_code == 200
    body = response.json()
    assert body["modelName"] == "Pneumonia Detection v1.4"
    assert body["monitoringDemo"]["status"] == "Monitoring"


def test_model_explainability_endpoint_returns_surface_for_valid_model() -> None:
    response = client.get("/api/model-explainability/pneumonia-detection-v1-4")

    assert response.status_code == 200
    body = response.json()
    assert body["modelName"] == "Pneumonia Detection v1.4"
    assert body["explanationDemo"]["status"] == "Demonstration only"


def test_model_health_missing_slug_returns_404() -> None:
    response = client.get("/api/model-health/not-real")

    assert response.status_code == 404
    assert response.json()["detail"] == "Model health surface not found"


def test_model_explainability_missing_slug_returns_404() -> None:
    response = client.get("/api/model-explainability/not-real")

    assert response.status_code == 404
    assert response.json()["detail"] == "Model explainability surface not found"
