from __future__ import annotations

from pydantic import BaseModel


class NetworkMetric(BaseModel):
    label: str
    value: str


class GlobalModelCard(BaseModel):
    status: str
    evidence: str
    privacy: str
    explainability: str
    readiness: str


class NetworkSurface(BaseModel):
    metrics: list[NetworkMetric]
    timeline: list[str]
    globalModel: GlobalModelCard
