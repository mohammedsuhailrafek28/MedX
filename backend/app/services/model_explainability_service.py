from __future__ import annotations

from backend.app.models.model_surfaces import ModelExplainabilitySurface
from backend.app.services.json_store import read_json
from backend.app.services.model_service import get_model


def list_model_explainability_surfaces() -> list[ModelExplainabilitySurface]:
    return [ModelExplainabilitySurface.model_validate(item) for item in read_json("model_explainability.json")]


def get_model_explainability_surface(model_slug: str) -> ModelExplainabilitySurface | None:
    configured = next((surface for surface in list_model_explainability_surfaces() if surface.slug == model_slug), None)
    if configured is not None:
        return configured

    model = get_model(model_slug)
    if model is None:
        return None

    return ModelExplainabilitySurface(
        slug=model.slug,
        modelName=model.name,
        version=model.version,
        explanationDemo=model.explanationDemo,
        limits=[
            "Heatmaps are not medical proof.",
            "Explainability does not equal correctness.",
            "Human review is required.",
            "Clinical validation is not complete.",
        ],
    )
