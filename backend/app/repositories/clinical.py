from __future__ import annotations

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.models.clinical import AgentEvent
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import ClinicalAlert
from backend.app.models.clinical import Hospital
from backend.app.models.clinical import LocalLearningEvidence
from backend.app.models.clinical import Medication
from backend.app.models.clinical import NearMiss
from backend.app.models.clinical import Override
from backend.app.models.clinical import Patient
from backend.app.models.clinical import PharmacistIntervention
from backend.app.models.clinical import PharmacistReview
from backend.app.models.clinical import PharmacistReviewStatus
from backend.app.models.clinical import Prescription
from backend.app.models.clinical import PrescriptionItem
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import Stage8EvidenceLineage
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole


class ClinicalRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_hospital(self, hospital_id: int) -> Hospital | None:
        return await self.session.get(Hospital, hospital_id)

    async def list_hospitals(self) -> list[Hospital]:
        result = await self.session.execute(select(Hospital).options(selectinload(Hospital.users)).order_by(Hospital.code.asc()))
        return list(result.scalars().all())

    async def get_user(self, user_id: int) -> User | None:
        result = await self.session.execute(select(User).options(selectinload(User.hospital)).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def list_doctors(self) -> list[User]:
        result = await self.session.execute(
            select(User).options(selectinload(User.hospital)).where(User.role == UserRole.DOCTOR).order_by(User.name.asc())
        )
        return list(result.scalars().all())

    async def list_pharmacists(self) -> list[User]:
        result = await self.session.execute(
            select(User).options(selectinload(User.hospital)).where(User.role == UserRole.PHARMACIST).order_by(User.name.asc())
        )
        return list(result.scalars().all())

    async def get_pharmacist_by_email(self, email: str) -> User | None:
        result = await self.session.execute(
            select(User).options(selectinload(User.hospital)).where(and_(User.email == email, User.role == UserRole.PHARMACIST))
        )
        return result.scalar_one_or_none()

    async def get_doctor_by_email(self, email: str) -> User | None:
        result = await self.session.execute(
            select(User).options(selectinload(User.hospital)).where(and_(User.email == email, User.role == UserRole.DOCTOR))
        )
        return result.scalar_one_or_none()

    async def get_patient(self, patient_id: int) -> Patient | None:
        result = await self.session.execute(
            select(Patient)
            .options(
                selectinload(Patient.hospital),
                selectinload(Patient.prescriptions)
                .selectinload(Prescription.items)
                .selectinload(PrescriptionItem.medication),
                selectinload(Patient.prescriptions).selectinload(Prescription.alerts),
            )
            .where(Patient.id == patient_id)
        )
        return result.scalar_one_or_none()

    async def list_patients_for_hospital(self, hospital_id: int) -> list[Patient]:
        result = await self.session.execute(
            select(Patient).options(selectinload(Patient.hospital)).where(Patient.hospital_id == hospital_id).order_by(Patient.name.asc())
        )
        return list(result.scalars().all())

    async def list_medications(self) -> list[Medication]:
        result = await self.session.execute(select(Medication).order_by(Medication.generic_name.asc()))
        return list(result.scalars().all())

    async def get_medication(self, medication_id: int) -> Medication | None:
        return await self.session.get(Medication, medication_id)

    async def create_prescription(self, **values: object) -> Prescription:
        prescription = Prescription(**values)
        self.session.add(prescription)
        await self.session.flush()
        await self.session.refresh(prescription)
        return prescription

    async def get_prescription(self, prescription_id: int) -> Prescription | None:
        result = await self.session.execute(
            select(Prescription)
            .options(
                selectinload(Prescription.patient),
                selectinload(Prescription.doctor),
                selectinload(Prescription.hospital),
                selectinload(Prescription.items).selectinload(PrescriptionItem.medication),
                selectinload(Prescription.alerts).selectinload(ClinicalAlert.overrides),
                selectinload(Prescription.pharmacist_reviews).selectinload(PharmacistReview.interventions),
                selectinload(Prescription.pharmacist_reviews).selectinload(PharmacistReview.near_misses),
                selectinload(Prescription.learning_evidence),
            )
            .where(Prescription.id == prescription_id)
        )
        return result.scalar_one_or_none()

    async def list_prescriptions_for_patient(self, patient_id: int) -> list[Prescription]:
        result = await self.session.execute(
            select(Prescription)
            .options(
                selectinload(Prescription.items).selectinload(PrescriptionItem.medication),
                selectinload(Prescription.alerts).selectinload(ClinicalAlert.overrides),
                selectinload(Prescription.pharmacist_reviews),
            )
            .where(Prescription.patient_id == patient_id)
            .order_by(Prescription.created_at.desc(), Prescription.id.desc())
        )
        return list(result.scalars().all())

    async def list_recent_prescriptions_for_hospital(self, hospital_id: int, *, limit: int = 10) -> list[Prescription]:
        result = await self.session.execute(
            select(Prescription)
            .options(selectinload(Prescription.patient), selectinload(Prescription.alerts), selectinload(Prescription.pharmacist_reviews))
            .where(Prescription.hospital_id == hospital_id)
            .order_by(Prescription.created_at.desc(), Prescription.id.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def add_prescription_item(self, **values: object) -> PrescriptionItem:
        item = PrescriptionItem(**values)
        self.session.add(item)
        await self.session.flush()
        await self.session.refresh(item)
        return item

    async def get_prescription_item(self, item_id: int) -> PrescriptionItem | None:
        return await self.session.get(PrescriptionItem, item_id)

    async def delete_prescription_item(self, item: PrescriptionItem) -> None:
        await self.session.delete(item)
        await self.session.flush()

    async def list_alerts_for_prescription(self, prescription_id: int) -> list[ClinicalAlert]:
        result = await self.session.execute(
            select(ClinicalAlert)
            .options(selectinload(ClinicalAlert.overrides))
            .where(ClinicalAlert.prescription_id == prescription_id)
            .order_by(ClinicalAlert.created_at.asc(), ClinicalAlert.id.asc())
        )
        return list(result.scalars().all())

    async def list_high_risk_alerts_for_hospital(self, hospital_id: int, *, limit: int = 10) -> list[ClinicalAlert]:
        result = await self.session.execute(
            select(ClinicalAlert)
            .options(selectinload(ClinicalAlert.prescription))
            .join(Prescription, Prescription.id == ClinicalAlert.prescription_id)
            .where(
                and_(
                    Prescription.hospital_id == hospital_id,
                    ClinicalAlert.severity.in_(["HIGH", "CRITICAL"]),
                    ClinicalAlert.status.in_(["OPEN", "ACCEPTED", "OVERRIDDEN"]),
                )
            )
            .order_by(ClinicalAlert.created_at.desc(), ClinicalAlert.id.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def list_current_alerts_for_run(self, prescription_id: int, run_id: str) -> list[ClinicalAlert]:
        result = await self.session.execute(
            select(ClinicalAlert)
            .options(selectinload(ClinicalAlert.overrides))
            .where(and_(ClinicalAlert.prescription_id == prescription_id, ClinicalAlert.review_run_id == run_id))
            .order_by(ClinicalAlert.created_at.asc(), ClinicalAlert.id.asc())
        )
        return list(result.scalars().all())

    async def create_alert(self, **values: object) -> ClinicalAlert:
        alert = ClinicalAlert(**values)
        self.session.add(alert)
        await self.session.flush()
        await self.session.refresh(alert)
        return alert

    async def get_alert(self, alert_id: int) -> ClinicalAlert | None:
        result = await self.session.execute(
            select(ClinicalAlert).options(selectinload(ClinicalAlert.overrides)).where(ClinicalAlert.id == alert_id)
        )
        return result.scalar_one_or_none()

    async def create_override(self, **values: object) -> Override:
        override = Override(**values)
        self.session.add(override)
        await self.session.flush()
        await self.session.refresh(override)
        return override

    async def create_agent_event(self, **values: object) -> AgentEvent:
        event = AgentEvent(**values)
        self.session.add(event)
        await self.session.flush()
        await self.session.refresh(event)
        return event

    async def create_pharmacist_review(self, **values: object) -> PharmacistReview:
        review = PharmacistReview(**values)
        self.session.add(review)
        await self.session.flush()
        await self.session.refresh(review)
        return review

    async def get_pharmacist_review(self, review_id: int) -> PharmacistReview | None:
        result = await self.session.execute(
            select(PharmacistReview)
            .options(
                selectinload(PharmacistReview.prescription)
                .selectinload(Prescription.patient),
                selectinload(PharmacistReview.prescription)
                .selectinload(Prescription.doctor),
                selectinload(PharmacistReview.prescription)
                .selectinload(Prescription.hospital),
                selectinload(PharmacistReview.prescription)
                .selectinload(Prescription.items)
                .selectinload(PrescriptionItem.medication),
                selectinload(PharmacistReview.prescription)
                .selectinload(Prescription.alerts)
                .selectinload(ClinicalAlert.overrides),
                selectinload(PharmacistReview.interventions),
                selectinload(PharmacistReview.near_misses),
                selectinload(PharmacistReview.pharmacist).selectinload(User.hospital),
            )
            .where(PharmacistReview.id == review_id)
        )
        return result.scalar_one_or_none()

    async def list_pharmacist_reviews_for_hospital(self, hospital_id: int) -> list[PharmacistReview]:
        result = await self.session.execute(
            select(PharmacistReview)
            .options(
                selectinload(PharmacistReview.prescription).selectinload(Prescription.patient),
                selectinload(PharmacistReview.prescription).selectinload(Prescription.doctor),
                selectinload(PharmacistReview.prescription).selectinload(Prescription.items).selectinload(PrescriptionItem.medication),
                selectinload(PharmacistReview.prescription).selectinload(Prescription.alerts).selectinload(ClinicalAlert.overrides),
                selectinload(PharmacistReview.pharmacist),
                selectinload(PharmacistReview.interventions),
                selectinload(PharmacistReview.near_misses),
            )
            .where(PharmacistReview.hospital_id == hospital_id)
            .order_by(PharmacistReview.created_at.desc(), PharmacistReview.id.desc())
        )
        return list(result.scalars().all())

    async def get_active_pharmacist_review_for_prescription(self, prescription_id: int) -> PharmacistReview | None:
        result = await self.session.execute(
            select(PharmacistReview)
            .where(
                and_(
                    PharmacistReview.prescription_id == prescription_id,
                    PharmacistReview.status.in_(
                        [
                            PharmacistReviewStatus.CREATED,
                            PharmacistReviewStatus.ACTIVE,
                            PharmacistReviewStatus.APPROVED,
                            PharmacistReviewStatus.HELD,
                            PharmacistReviewStatus.READY_TO_DISPENSE,
                        ]
                    ),
                )
            )
            .order_by(PharmacistReview.created_at.desc(), PharmacistReview.id.desc())
        )
        return result.scalar_one_or_none()

    async def create_pharmacist_intervention(self, **values: object) -> PharmacistIntervention:
        intervention = PharmacistIntervention(**values)
        self.session.add(intervention)
        await self.session.flush()
        await self.session.refresh(intervention)
        return intervention

    async def list_interventions_for_review(self, review_id: int) -> list[PharmacistIntervention]:
        result = await self.session.execute(
            select(PharmacistIntervention)
            .where(PharmacistIntervention.pharmacist_review_id == review_id)
            .order_by(PharmacistIntervention.created_at.asc(), PharmacistIntervention.id.asc())
        )
        return list(result.scalars().all())

    async def get_matching_intervention(
        self,
        review_id: int,
        *,
        reason_code: str,
        description: str,
        intervention_type: object,
    ) -> PharmacistIntervention | None:
        result = await self.session.execute(
            select(PharmacistIntervention).where(
                and_(
                    PharmacistIntervention.pharmacist_review_id == review_id,
                    PharmacistIntervention.reason_code == reason_code,
                    PharmacistIntervention.description == description,
                    PharmacistIntervention.intervention_type == intervention_type,
                )
            )
        )
        return result.scalar_one_or_none()

    async def create_near_miss(self, **values: object) -> NearMiss:
        near_miss = NearMiss(**values)
        self.session.add(near_miss)
        await self.session.flush()
        await self.session.refresh(near_miss)
        return near_miss

    async def list_near_misses_for_review(self, review_id: int) -> list[NearMiss]:
        result = await self.session.execute(
            select(NearMiss).where(NearMiss.pharmacist_review_id == review_id).order_by(NearMiss.created_at.asc(), NearMiss.id.asc())
        )
        return list(result.scalars().all())

    async def get_matching_near_miss(
        self,
        review_id: int,
        *,
        event_type: str,
        description: str,
        potential_harm: str,
    ) -> NearMiss | None:
        result = await self.session.execute(
            select(NearMiss).where(
                and_(
                    NearMiss.pharmacist_review_id == review_id,
                    NearMiss.event_type == event_type,
                    NearMiss.description == description,
                    NearMiss.potential_harm == potential_harm,
                )
            )
        )
        return result.scalar_one_or_none()

    async def create_local_learning_evidence(self, **values: object) -> LocalLearningEvidence:
        evidence = LocalLearningEvidence(**values)
        self.session.add(evidence)
        await self.session.flush()
        await self.session.refresh(evidence)
        return evidence

    async def list_local_learning_evidence(self, hospital_id: int) -> list[LocalLearningEvidence]:
        result = await self.session.execute(
            select(LocalLearningEvidence)
            .where(LocalLearningEvidence.hospital_id == hospital_id)
            .order_by(LocalLearningEvidence.created_at.desc(), LocalLearningEvidence.id.desc())
        )
        return list(result.scalars().all())

    async def list_local_learning_evidence_for_prescription(self, prescription_id: int) -> list[LocalLearningEvidence]:
        result = await self.session.execute(
            select(LocalLearningEvidence)
            .where(LocalLearningEvidence.prescription_id == prescription_id)
            .order_by(LocalLearningEvidence.created_at.asc(), LocalLearningEvidence.id.asc())
        )
        return list(result.scalars().all())

    async def get_stage8_lineage_for_evidence(self, evidence_id: int) -> Stage8EvidenceLineage | None:
        result = await self.session.execute(select(Stage8EvidenceLineage).where(Stage8EvidenceLineage.evidence_id == evidence_id))
        return result.scalar_one_or_none()

    async def upsert_stage8_lineage(
        self,
        *,
        evidence_id: int,
        hospital_id: int,
        near_miss_id: int | None,
        audit_correlation_id: str,
    ) -> Stage8EvidenceLineage:
        existing = await self.get_stage8_lineage_for_evidence(evidence_id)
        if existing is not None:
            return existing
        lineage = Stage8EvidenceLineage(
            evidence_id=evidence_id,
            hospital_id=hospital_id,
            near_miss_id=near_miss_id,
            state="RECORDED_LOCAL",
            dataset_manifest_hash="",
            federation_experiment_id=None,
            client_result_id=None,
            model_version_id=None,
            model_weights_hash="",
            audit_correlation_id=audit_correlation_id,
            privacy_label="Hospital-local prototype evidence; patient identifiers excluded from federation artifacts",
        )
        self.session.add(lineage)
        await self.session.flush()
        await self.session.refresh(lineage)
        return lineage

    async def list_agent_events(
        self,
        *,
        prescription_id: int | None = None,
        correlation_id: str | None = None,
        run_id: str | None = None,
        agent_name: str | None = None,
        execution_status: str | None = None,
    ) -> list[AgentEvent]:
        query = select(AgentEvent).order_by(AgentEvent.created_at.asc(), AgentEvent.id.asc())
        if prescription_id is not None:
            query = query.where(AgentEvent.prescription_id == prescription_id)
        if correlation_id is not None:
            query = query.where(AgentEvent.correlation_id == correlation_id)
        if run_id is not None:
            query = query.where(AgentEvent.run_id == run_id)
        if agent_name is not None:
            query = query.where(AgentEvent.agent_name == agent_name)
        if execution_status is not None:
            query = query.where(AgentEvent.execution_status == execution_status)
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def get_run_events(self, run_id: str) -> list[AgentEvent]:
        return await self.list_agent_events(run_id=run_id)

    async def mark_alerts_superseded(self, prescription_id: int) -> None:
        alerts = await self.list_alerts_for_prescription(prescription_id)
        for alert in alerts:
            if alert.status in {AlertStatus.OPEN, AlertStatus.ACCEPTED}:
                alert.status = AlertStatus.RESOLVED
                alert.decision = "Superseded by prescription revision."
        await self.session.flush()

    async def invalidate_patient_reviews(self, patient_id: int) -> None:
        prescriptions = await self.list_prescriptions_for_patient(patient_id)
        for prescription in prescriptions:
            if prescription.status == PrescriptionStatus.FINALISED:
                continue
            await self.mark_alerts_superseded(prescription.id)
            prescription.status = PrescriptionStatus.DRAFT
            prescription.last_review_signature = None
            prescription.last_review_run_id = None
            prescription.last_reviewed_at = None
        await self.session.flush()

    async def commit(self) -> None:
        await self.session.commit()

    async def refresh(self, instance: object) -> None:
        await self.session.refresh(instance)

    async def rollback(self) -> None:
        await self.session.rollback()
