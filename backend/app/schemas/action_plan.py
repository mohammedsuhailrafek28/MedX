from pydantic import BaseModel


class ActionPlanRead(BaseModel):
    id: int
    review_id: int
    priority: int
    severity: str
    title: str
    reason: str
    recommended_action: str
    expected_outcome: str

    model_config = {"from_attributes": True}
