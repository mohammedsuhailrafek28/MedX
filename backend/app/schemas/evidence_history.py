from datetime import datetime

from pydantic import BaseModel


class EvidenceHistoryItem(BaseModel):
    artifact_id: int
    review_id: int
    filename: str
    artifact_type: str
    source: str
    review_timestamp: datetime
    evidence_strength: str
    privacy_status: str
    deployment_readiness: str
    confidence: int
    action_count: int
