from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.action_plan import ActionPlan


class ActionPlanRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_many(self, rows: list[dict[str, object]]) -> list[ActionPlan]:
        plans = [ActionPlan(**row) for row in rows]
        self.session.add_all(plans)
        await self.session.commit()
        for plan in plans:
            await self.session.refresh(plan)
        return plans

    async def list_for_review(self, review_id: int) -> list[ActionPlan]:
        result = await self.session.execute(
            select(ActionPlan).where(ActionPlan.review_id == review_id).order_by(ActionPlan.priority)
        )
        return list(result.scalars().all())
