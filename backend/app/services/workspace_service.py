from __future__ import annotations

from backend.app.models.workspace import Workspace
from backend.app.services.json_store import read_json


def list_workspaces() -> list[Workspace]:
    return [Workspace.model_validate(item) for item in read_json("workspaces.json")]


def get_workspace(slug: str) -> Workspace | None:
    return next((workspace for workspace in list_workspaces() if workspace.slug == slug), None)
