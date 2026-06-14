from datetime import datetime

from pydantic import BaseModel


class WorkspaceCreate(BaseModel):
    slug: str
    name: str
    organization_type: str = "Hospital Network"
    description: str
    status: str = "Active"
    privacy_status: str = "Patient data remains local"
    evidence_count: int = 0
    model_count: int = 0


class WorkspaceRead(WorkspaceCreate):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
