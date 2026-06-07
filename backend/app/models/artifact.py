from __future__ import annotations

from pydantic import BaseModel


class Artifact(BaseModel):
    slug: str
    title: str
    artifactType: str
    source: str
    available: bool
    claimStatus: str
    summary: str
