from __future__ import annotations

from pydantic import BaseModel


class AuditEvent(BaseModel):
    id: str
    timestamp: str
    actor: str
    action: str
    scope: str
    claimBoundary: str
