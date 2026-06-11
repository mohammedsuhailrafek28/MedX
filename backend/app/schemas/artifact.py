from datetime import datetime

from pydantic import BaseModel


class ArtifactRead(BaseModel):
    id: int
    filename: str
    artifact_type: str
    source: str
    uploaded_at: datetime
    file_path: str
    content_hash: str
    status: str

    model_config = {"from_attributes": True}
