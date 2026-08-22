from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.models.clinical import Hospital
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole
from backend.app.models.sentinel import HospitalTrustState
from backend.app.models.sentinel import SentinelComparisonProof
from backend.app.models.sentinel import SentinelClientAssessment
from backend.app.models.sentinel import SentinelEvent
from backend.app.models.sentinel import SentinelRun
from backend.app.models.sentinel import SentinelSiteAssessment


class SentinelRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_admin(self, user_id: int) -> User | None:
        result = await self.session.execute(select(User).where(User.id == user_id, User.role == UserRole.FEDERATION_ADMIN))
        return result.scalar_one_or_none()

    async def list_admins(self) -> list[User]:
        result = await self.session.execute(select(User).where(User.role == UserRole.FEDERATION_ADMIN).order_by(User.name.asc()))
        return list(result.scalars().all())

    async def list_runs(self) -> list[SentinelRun]:
        result = await self.session.execute(select(SentinelRun).order_by(SentinelRun.created_at.desc(), SentinelRun.id.desc()))
        return list(result.scalars().all())

    async def list_comparison_proofs(self) -> list[SentinelComparisonProof]:
        result = await self.session.execute(
            select(SentinelComparisonProof).order_by(SentinelComparisonProof.created_at.desc(), SentinelComparisonProof.id.desc())
        )
        return list(result.scalars().all())

    async def get_comparison_proof(self, proof_id: int) -> SentinelComparisonProof | None:
        return await self.session.get(SentinelComparisonProof, proof_id)

    async def get_run(self, run_id: int) -> SentinelRun | None:
        result = await self.session.execute(
            select(SentinelRun)
            .options(
                selectinload(SentinelRun.client_assessments).selectinload(SentinelClientAssessment.hospital),
                selectinload(SentinelRun.site_assessments).selectinload(SentinelSiteAssessment.hospital),
                selectinload(SentinelRun.events).selectinload(SentinelEvent.hospital),
            )
            .where(SentinelRun.id == run_id)
        )
        return result.scalar_one_or_none()

    async def list_events(self, run_id: int) -> list[SentinelEvent]:
        result = await self.session.execute(
            select(SentinelEvent).where(SentinelEvent.run_id == run_id).order_by(SentinelEvent.created_at.asc(), SentinelEvent.id.asc())
        )
        return list(result.scalars().all())

    async def list_client_assessments(self, run_id: int) -> list[SentinelClientAssessment]:
        result = await self.session.execute(
            select(SentinelClientAssessment)
            .options(selectinload(SentinelClientAssessment.hospital))
            .where(SentinelClientAssessment.run_id == run_id)
            .order_by(SentinelClientAssessment.hospital_id.asc(), SentinelClientAssessment.id.asc())
        )
        return list(result.scalars().all())

    async def list_site_assessments(self, run_id: int) -> list[SentinelSiteAssessment]:
        result = await self.session.execute(
            select(SentinelSiteAssessment)
            .options(selectinload(SentinelSiteAssessment.hospital))
            .where(SentinelSiteAssessment.run_id == run_id)
            .order_by(SentinelSiteAssessment.hospital_id.asc(), SentinelSiteAssessment.id.asc())
        )
        return list(result.scalars().all())

    async def list_trust_states(self) -> list[HospitalTrustState]:
        result = await self.session.execute(
            select(HospitalTrustState).options(selectinload(HospitalTrustState.hospital)).order_by(HospitalTrustState.hospital_id.asc())
        )
        return list(result.scalars().all())

    async def get_trust_state(self, hospital_id: int) -> HospitalTrustState | None:
        result = await self.session.execute(
            select(HospitalTrustState).options(selectinload(HospitalTrustState.hospital)).where(HospitalTrustState.hospital_id == hospital_id)
        )
        return result.scalar_one_or_none()

    async def list_hospitals(self) -> list[Hospital]:
        result = await self.session.execute(select(Hospital).order_by(Hospital.code.asc()))
        return list(result.scalars().all())

    async def commit(self) -> None:
        await self.session.commit()
