from datetime import datetime

from pydantic import BaseModel


class EvidenceReviewRead(BaseModel):
    id: int
    artifact_id: int
    evidence_strength: str
    privacy_status: str
    explainability_status: str
    calibration_status: str
    clinical_validation_status: str
    deployment_readiness: str
    recommendation: str
    confidence: int
    created_at: datetime

    model_config = {"from_attributes": True}
