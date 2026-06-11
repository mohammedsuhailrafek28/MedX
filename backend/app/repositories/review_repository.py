from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.evidence_review import EvidenceReview


class EvidenceReviewRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, **values: object) -> EvidenceReview:
        review = EvidenceReview(**values)
        self.session.add(review)
        await self.session.commit()
        await self.session.refresh(review)
        return review

    async def get(self, review_id: int) -> EvidenceReview | None:
        return await self.session.get(EvidenceReview, review_id)
