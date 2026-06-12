from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.action_plan import ActionPlan
from backend.app.models.artifact import Artifact
from backend.app.models.evidence_review import EvidenceReview


class EvidenceHistoryRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list(self) -> list[dict[str, object]]:
        statement = (
            select(
                Artifact.id.label("artifact_id"),
                EvidenceReview.id.label("review_id"),
                Artifact.filename,
                Artifact.artifact_type,
                Artifact.source,
                EvidenceReview.created_at.label("review_timestamp"),
                EvidenceReview.evidence_strength,
                EvidenceReview.privacy_status,
                EvidenceReview.deployment_readiness,
                EvidenceReview.confidence,
                func.count(ActionPlan.id).label("action_count"),
            )
            .join(EvidenceReview, EvidenceReview.artifact_id == Artifact.id)
            .outerjoin(ActionPlan, ActionPlan.review_id == EvidenceReview.id)
            .group_by(Artifact.id, EvidenceReview.id)
            .order_by(EvidenceReview.created_at.desc())
        )
        result = await self.session.execute(statement)
        return [dict(row._mapping) for row in result.all()]
