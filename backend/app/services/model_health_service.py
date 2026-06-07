from __future__ import annotations

from backend.app.models.model_surfaces import ModelHealthSurface
from backend.app.services.json_store import read_json
from backend.app.services.model_service import get_model


def list_model_health_surfaces() -> list[ModelHealthSurface]:
    return [ModelHealthSurface.model_validate(item) for item in read_json("model_health.json")]


def get_model_health_surface(model_slug: str) -> ModelHealthSurface | None:
    configured = next((surface for surface in list_model_health_surfaces() if surface.slug == model_slug), None)
    if configured is not None:
        return configured

    model = get_model(model_slug)
    if model is None:
        return None

    return ModelHealthSurface(
        slug=model.slug,
        modelName=model.name,
        monitoringDemo=model.monitoringDemo,
        claimBoundaries=[
            "Not live clinical monitoring",
            "Not patient safety certification",
            "Not regulatory monitoring",
            "Not a replacement for human review",
        ],
    )
