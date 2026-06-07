from __future__ import annotations

from pydantic import BaseModel


class MissionControlSummary(BaseModel):
    activeInstitutions: int
    collaborativeWorkspaces: int
    sharedModels: int
    evidenceReports: int
    modelsUnderMonitoring: int
    privacyStatus: str
    stableModels: int
    modelsNeedingReview: int
    driftSignalsDetected: int
    claimBoundary: str
