from __future__ import annotations

from pydantic import BaseModel


class ExplainabilityDemo(BaseModel):
    prediction: str
    confidence: str
    status: str
    highlightedRegion: str
    evidenceReport: str
    privacyStatus: str


class InstitutionDrift(BaseModel):
    institution: str
    driftPercentage: int
    severity: str
    recommendation: str


class MonitoringDemo(BaseModel):
    status: str
    overallHealth: str
    lastChecked: str
    healthStatus: str
    driftSignals: list[str]
    institutionDrift: list[InstitutionDrift]
    timeline: list[str]
    suggestedActions: list[str]


class HealthcareModel(BaseModel):
    slug: str
    name: str
    status: str
    evidence: str
    explainability: str
    privacyStrength: str
    researchStatus: str
    qualityScore: str
    lastUpdated: str
    version: str
    overview: str
    readiness: str
    timeline: list[str]
    explanationDemo: ExplainabilityDemo
    monitoringDemo: MonitoringDemo
