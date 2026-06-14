from datetime import datetime

from pydantic import BaseModel


class AuditEventRead(BaseModel):
    id: int
    event_type: str
    entity_type: str
    entity_id: int
    title: str
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}
