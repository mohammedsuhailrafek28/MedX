from datetime import datetime

from pydantic import BaseModel


class HealthcareModelCreate(BaseModel):
    slug: str
    name: str
    version: str
    modality: str
    collaboration_type: str = "Multi Institution"
    workspace_slug: str = "apollo"
    status: str = "Experimental"
    evidence_status: str = "Pending"
    explainability_status: str = "Available"
    privacy_status: str = "Standard Federated Learning"
    monitoring_status: str = "Healthy"
    confidence: int = 72


class HealthcareModelRead(BaseModel):
    id: int
    slug: str
    name: str
    version: str
    modality: str
    collaboration_type: str
    workspace_id: int
    status: str
    evidence_status: str
    explainability_status: str
    privacy_status: str
    monitoring_status: str
    confidence: int
    created_at: datetime

    model_config = {"from_attributes": True}
