from __future__ import annotations

from pydantic import BaseModel


class EvidenceCard(BaseModel):
    label: str
    value: str
    detail: str


class EvidenceSurface(BaseModel):
    cards: list[EvidenceCard]
    strongestLimitation: str
    reportSummary: str
    claimBoundary: str
