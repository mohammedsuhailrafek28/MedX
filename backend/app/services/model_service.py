from __future__ import annotations

from backend.app.models.healthcare_model import HealthcareModel
from backend.app.services.json_store import read_json


def list_models() -> list[HealthcareModel]:
    return [HealthcareModel.model_validate(item) for item in read_json("models.json")]


def get_model(slug: str) -> HealthcareModel | None:
    return next((model for model in list_models() if model.slug == slug), None)
