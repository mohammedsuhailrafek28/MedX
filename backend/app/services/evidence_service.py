from __future__ import annotations

from backend.app.models.evidence import EvidenceSurface
from backend.app.services.json_store import read_json


def get_evidence_surface() -> EvidenceSurface:
    return EvidenceSurface.model_validate(read_json("evidence.json"))
