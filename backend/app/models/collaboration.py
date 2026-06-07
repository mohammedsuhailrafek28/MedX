from __future__ import annotations

from pydantic import BaseModel


class Collaboration(BaseModel):
    name: str
    partners: str
    purpose: str
    evidence: str
