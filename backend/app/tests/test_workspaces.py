from __future__ import annotations

from backend.app.tests.conftest import client


def test_list_workspaces_returns_demo_workspaces() -> None:
    response = client.get("/api/workspaces")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 4
    assert body[0]["slug"] == "apollo"
    assert body[0]["privacyStatus"] == "Patient data remains inside institutions"


def test_get_workspace_by_slug() -> None:
    response = client.get("/api/workspaces/apollo")

    assert response.status_code == 200
    assert response.json()["name"] == "Apollo Workspace"


def test_get_workspace_missing_slug_returns_404() -> None:
    response = client.get("/api/workspaces/not-real")

    assert response.status_code == 404
    assert response.json()["detail"] == "Workspace not found"
