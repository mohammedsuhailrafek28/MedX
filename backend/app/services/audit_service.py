from __future__ import annotations

from backend.app.models.audit import AuditEvent
from backend.app.services.json_store import read_json


def list_audit_events() -> list[AuditEvent]:
    return [AuditEvent.model_validate(item) for item in read_json("audit_log.json")]
