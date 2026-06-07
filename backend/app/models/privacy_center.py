from __future__ import annotations

from pydantic import BaseModel


class LabelValue(BaseModel):
    label: str
    value: str


class PrivacyBudget(BaseModel):
    label: str
    status: str
    epsilon: str
    explanation: str


class PrivacyCenterSurface(BaseModel):
    overview: list[LabelValue]
    budget: PrivacyBudget
    dataMovementSteps: list[str]
    trustControls: list[str]
    claimBoundaries: list[str]
