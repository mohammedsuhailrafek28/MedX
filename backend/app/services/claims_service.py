from __future__ import annotations

from backend.app.models.claims import ClaimsSurface
from backend.app.services.json_store import read_json


def get_claims_surface() -> ClaimsSurface:
    return ClaimsSurface.model_validate(read_json("claims.json"))
