from __future__ import annotations

from backend.app.models.artifact import Artifact
from backend.app.services.json_store import read_json


def list_artifacts() -> list[Artifact]:
    return [Artifact.model_validate(item) for item in read_json("artifacts.json")]


def get_artifact(slug: str) -> Artifact | None:
    return next((artifact for artifact in list_artifacts() if artifact.slug == slug), None)
