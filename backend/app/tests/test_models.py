from __future__ import annotations

from backend.app.tests.conftest import client


def test_list_models_returns_registry_data() -> None:
    response = client.get("/api/models")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 5
    assert body[0]["slug"] == "pneumonia-detection-v1-4"
    assert body[0]["monitoringDemo"]["status"] == "Monitoring"


def test_get_model_by_slug() -> None:
    response = client.get("/api/models/pneumonia-detection-v1-4")

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Pneumonia Detection v1.4"
    assert body["explanationDemo"]["status"] == "Demonstration only"


def test_get_model_missing_slug_returns_404() -> None:
    response = client.get("/api/models/not-real")

    assert response.status_code == 404
    assert response.json()["detail"] == "Model not found"
