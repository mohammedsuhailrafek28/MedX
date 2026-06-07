from __future__ import annotations

from pydantic import BaseModel

from backend.app.models.healthcare_model import ExplainabilityDemo, MonitoringDemo


class ModelHealthSurface(BaseModel):
    slug: str
    modelName: str
    monitoringDemo: MonitoringDemo
    claimBoundaries: list[str]


class ModelExplainabilitySurface(BaseModel):
    slug: str
    modelName: str
    version: str
    explanationDemo: ExplainabilityDemo
    limits: list[str]
