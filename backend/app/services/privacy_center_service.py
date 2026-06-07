from __future__ import annotations

from backend.app.models.privacy_center import PrivacyCenterSurface
from backend.app.services.json_store import read_json


def get_privacy_center_surface() -> PrivacyCenterSurface:
    return PrivacyCenterSurface.model_validate(read_json("privacy_center.json"))
