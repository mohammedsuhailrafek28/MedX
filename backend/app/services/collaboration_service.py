from __future__ import annotations

from backend.app.models.collaboration import Collaboration
from backend.app.services.json_store import read_json


def list_collaborations() -> list[Collaboration]:
    return [Collaboration.model_validate(item) for item in read_json("collaborations.json")]
