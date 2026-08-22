from __future__ import annotations

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.models.clinical import Hospital
from backend.app.models.clinical import LocalLearningEvidence
from backend.app.models.clinical import Prescription
from backend.app.models.clinical import PrescriptionItem
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole
from backend.app.models.federation import FederationClientResult
from backend.app.models.federation import FederationEvent
from backend.app.models.federation import FederationExperiment
from backend.app.models.federation import FederationExperimentStatus
from backend.app.models.federation import FederationModelVersion
from backend.app.models.federation import FederationRound
from backend.app.models.clinical import Stage8EvidenceLineage


class FederationRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_user(self, user_id: int) -> User | None:
        return await self.session.get(User, user_id)

    async def get_federation_admin(self, user_id: int) -> User | None:
        result = await self.session.execute(
            select(User).options(selectinload(User.hospital)).where(and_(User.id == user_id, User.role == UserRole.FEDERATION_ADMIN))
        )
        return result.scalar_one_or_none()

    async def list_hospitals(self) -> list[Hospital]:
        result = await self.session.execute(select(Hospital).order_by(Hospital.code.asc()))
        return list(result.scalars().all())

    async def list_federation_admins(self) -> list[User]:
        result = await self.session.execute(
            select(User).options(selectinload(User.hospital)).where(User.role == UserRole.FEDERATION_ADMIN).order_by(User.name.asc())
        )
        return list(result.scalars().all())

    async def list_hospital_evidence(self, hospital_id: int) -> list[LocalLearningEvidence]:
        result = await self.session.execute(
            select(LocalLearningEvidence)
            .options(
                selectinload(LocalLearningEvidence.prescription)
                .selectinload(Prescription.patient),
                selectinload(LocalLearningEvidence.prescription)
                .selectinload(Prescription.items)
                .selectinload(PrescriptionItem.medication),
                selectinload(LocalLearningEvidence.prescription)
                .selectinload(Prescription.hospital),
            )
            .where(LocalLearningEvidence.hospital_id == hospital_id)
            .order_by(LocalLearningEvidence.created_at.asc(), LocalLearningEvidence.id.asc())
        )
        return list(result.scalars().all())

    async def create_experiment(self, **values: object) -> FederationExperiment:
        experiment = FederationExperiment(**values)
        self.session.add(experiment)
        await self.session.flush()
        await self.session.refresh(experiment)
        return experiment

    async def get_experiment(self, experiment_id: int) -> FederationExperiment | None:
        result = await self.session.execute(
            select(FederationExperiment)
            .options(
                selectinload(FederationExperiment.rounds),
                selectinload(FederationExperiment.client_results).selectinload(FederationClientResult.hospital),
                selectinload(FederationExperiment.model_versions),
                selectinload(FederationExperiment.events),
            )
            .where(FederationExperiment.id == experiment_id)
        )
        return result.scalar_one_or_none()

    async def list_experiments(self) -> list[FederationExperiment]:
        result = await self.session.execute(select(FederationExperiment).order_by(FederationExperiment.created_at.desc(), FederationExperiment.id.desc()))
        return list(result.scalars().all())

    async def list_active_experiments(self) -> list[FederationExperiment]:
        result = await self.session.execute(
            select(FederationExperiment)
            .where(FederationExperiment.status == FederationExperimentStatus.RUNNING)
            .order_by(FederationExperiment.created_at.asc(), FederationExperiment.id.asc())
        )
        return list(result.scalars().all())

    async def create_round(self, **values: object) -> FederationRound:
        row = FederationRound(**values)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def get_round(self, experiment_id: int, round_number: int) -> FederationRound | None:
        result = await self.session.execute(
            select(FederationRound).where(
                and_(FederationRound.experiment_id == experiment_id, FederationRound.round_number == round_number)
            )
        )
        return result.scalar_one_or_none()

    async def list_rounds(self, experiment_id: int) -> list[FederationRound]:
        result = await self.session.execute(
            select(FederationRound)
            .where(FederationRound.experiment_id == experiment_id)
            .order_by(FederationRound.round_number.asc(), FederationRound.id.asc())
        )
        return list(result.scalars().all())

    async def create_client_result(self, **values: object) -> FederationClientResult:
        row = FederationClientResult(**values)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def list_client_results(self, experiment_id: int) -> list[FederationClientResult]:
        result = await self.session.execute(
            select(FederationClientResult)
            .options(selectinload(FederationClientResult.hospital))
            .where(FederationClientResult.experiment_id == experiment_id)
            .order_by(FederationClientResult.round_number.asc(), FederationClientResult.id.asc())
        )
        return list(result.scalars().all())

    async def create_model_version(self, **values: object) -> FederationModelVersion:
        row = FederationModelVersion(**values)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def list_model_versions(self) -> list[FederationModelVersion]:
        result = await self.session.execute(
            select(FederationModelVersion)
            .where(FederationModelVersion.experiment_id.is_not(None))
            .order_by(FederationModelVersion.created_at.desc(), FederationModelVersion.id.desc())
        )
        return list(result.scalars().all())

    async def get_model_version(self, model_version_id: int) -> FederationModelVersion | None:
        return await self.session.get(FederationModelVersion, model_version_id)

    async def get_latest_model_version(self) -> FederationModelVersion | None:
        result = await self.session.execute(
            select(FederationModelVersion).order_by(FederationModelVersion.created_at.desc(), FederationModelVersion.id.desc()).limit(1)
        )
        return result.scalar_one_or_none()

    async def get_prescription(self, prescription_id: int) -> Prescription | None:
        result = await self.session.execute(
            select(Prescription)
            .options(
                selectinload(Prescription.patient),
                selectinload(Prescription.hospital),
                selectinload(Prescription.items).selectinload(PrescriptionItem.medication),
            )
            .where(Prescription.id == prescription_id)
        )
        return result.scalar_one_or_none()

    async def list_stage8_lineage_for_hospital(self, hospital_id: int) -> list[Stage8EvidenceLineage]:
        result = await self.session.execute(
            select(Stage8EvidenceLineage)
            .options(
                selectinload(Stage8EvidenceLineage.evidence).selectinload(LocalLearningEvidence.prescription).selectinload(Prescription.patient),
                selectinload(Stage8EvidenceLineage.hospital),
            )
            .where(Stage8EvidenceLineage.hospital_id == hospital_id)
            .order_by(Stage8EvidenceLineage.created_at.desc(), Stage8EvidenceLineage.id.desc())
        )
        return list(result.scalars().all())

    async def list_stage8_lineage(self) -> list[Stage8EvidenceLineage]:
        result = await self.session.execute(
            select(Stage8EvidenceLineage)
            .options(selectinload(Stage8EvidenceLineage.evidence), selectinload(Stage8EvidenceLineage.hospital))
            .order_by(Stage8EvidenceLineage.created_at.desc(), Stage8EvidenceLineage.id.desc())
        )
        return list(result.scalars().all())

    async def create_event(self, **values: object) -> FederationEvent:
        event = FederationEvent(**values)
        self.session.add(event)
        await self.session.flush()
        await self.session.refresh(event)
        return event

    async def list_events(self, experiment_id: int) -> list[FederationEvent]:
        result = await self.session.execute(
            select(FederationEvent)
            .where(FederationEvent.experiment_id == experiment_id)
            .order_by(FederationEvent.created_at.asc(), FederationEvent.id.asc())
        )
        return list(result.scalars().all())

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()
