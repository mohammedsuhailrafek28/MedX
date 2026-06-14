from pydantic import BaseModel


class MissionControlLiveSummary(BaseModel):
    workspaces: int
    models: int
    artifacts: int
    evidence_reviews: int
    action_plans: int
    audit_events: int
    latest_audit: list[str]
