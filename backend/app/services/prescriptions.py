from __future__ import annotations

from datetime import datetime, UTC

from backend.app.agents.orchestrator import AgentOrchestrator
from backend.app.agents.context_agent import ContextAgent
from backend.app.agents.safety_agent import SafetyAgent
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import UserRole
from backend.app.repositories.clinical import ClinicalRepository
from backend.app.repositories.platform_repository import PlatformRepository
from backend.app.services.clinical_errors import ClinicalServiceError
from backend.app.services.pharmacy import PharmacyService


class PrescriptionsService:
    def __init__(self, repository: ClinicalRepository):
        self.repository = repository
        self.orchestrator = AgentOrchestrator(repository)

    async def _doctor(self, doctor_id: int):
        doctor = await self.repository.get_user(doctor_id)
        if doctor is None:
            raise ClinicalServiceError(404, "Doctor not found")
        if doctor.role != UserRole.DOCTOR:
            raise ClinicalServiceError(403, "Prototype clinical workflow requires a doctor identity")
        return doctor

    async def _prescription_for_doctor(self, doctor_id: int, prescription_id: int):
        doctor = await self._doctor(doctor_id)
        prescription = await self.repository.get_prescription(prescription_id)
        if prescription is None:
            raise ClinicalServiceError(404, "Prescription not found")
        if prescription.hospital_id != doctor.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        return doctor, prescription

    async def create_prescription(self, doctor_id: int, patient_id: int, clinical_notes: str):
        doctor = await self._doctor(doctor_id)
        patient = await self.repository.get_patient(patient_id)
        if patient is None:
            raise ClinicalServiceError(404, "Patient not found")
        if patient.hospital_id != doctor.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        prescription = await self.repository.create_prescription(
            patient_id=patient.id,
            doctor_id=doctor.id,
            hospital_id=doctor.hospital_id,
            status=PrescriptionStatus.DRAFT,
            clinical_notes=clinical_notes,
        )
        await PlatformRepository(self.repository.session).create_audit(
            event_type="clinical_prescription_created",
            entity_type="prescription",
            entity_id=prescription.id,
            title="Prototype prescription created",
            description="A Stage 1 prototype prescription draft was created.",
        )
        await self.repository.commit()
        return await self.repository.get_prescription(prescription.id)

    async def get_prescription(self, doctor_id: int, prescription_id: int):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        return prescription

    async def add_item(self, doctor_id: int, prescription_id: int, payload: dict[str, object]):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        self._ensure_editable(prescription)
        medication = await self.repository.get_medication(int(payload["medication_id"]))
        if medication is None:
            raise ClinicalServiceError(404, "Medication not found")
        item = await self.repository.add_prescription_item(prescription_id=prescription.id, **payload)
        await self._mark_prescription_revised(prescription)
        await self.repository.commit()
        return await self.repository.get_prescription_item(item.id)

    async def update_item(self, doctor_id: int, prescription_id: int, item_id: int, payload: dict[str, object]):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        self._ensure_editable(prescription)
        item = await self.repository.get_prescription_item(item_id)
        if item is None or item.prescription_id != prescription.id:
            raise ClinicalServiceError(404, "Prescription item not found")
        if "medication_id" in payload and payload["medication_id"] is not None:
            medication = await self.repository.get_medication(int(payload["medication_id"]))
            if medication is None:
                raise ClinicalServiceError(404, "Medication not found")
        for key, value in payload.items():
            if value is not None:
                setattr(item, key, value)
        await self._mark_prescription_revised(prescription)
        await self.repository.commit()
        return await self.repository.get_prescription_item(item.id)

    async def delete_item(self, doctor_id: int, prescription_id: int, item_id: int):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        self._ensure_editable(prescription)
        item = await self.repository.get_prescription_item(item_id)
        if item is None or item.prescription_id != prescription.id:
            raise ClinicalServiceError(404, "Prescription item not found")
        await self.repository.delete_prescription_item(item)
        await self._mark_prescription_revised(prescription)
        await self.repository.commit()

    async def review(self, doctor_id: int, prescription_id: int, *, force_refresh: bool = False):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        if prescription.status == PrescriptionStatus.FINALISED:
            raise ClinicalServiceError(409, "Finalised prescriptions cannot be reviewed again")
        if not prescription.items:
            raise ClinicalServiceError(409, "Cannot review an empty prescription")
        current_signature = self.orchestrator.build_signature(prescription)
        if force_refresh or prescription.last_review_signature != current_signature:
            await self.repository.mark_alerts_superseded(prescription.id)
        if force_refresh:
            prescription.last_review_signature = None
            prescription.last_review_run_id = None
            prescription.last_reviewed_at = None
        prescription.status = PrescriptionStatus.UNDER_REVIEW
        await self.repository.commit()
        prescription = await self.repository.get_prescription(prescription.id)
        try:
            response = await self.orchestrator.review(prescription)
        except Exception as exc:
            prescription = await self.repository.get_prescription(prescription.id)
            prescription.status = PrescriptionStatus.ALERTED
            await self.repository.commit()
            raise ClinicalServiceError(500, f"Prototype agent review failed: {exc}") from exc

        prescription = await self.repository.get_prescription(prescription.id)
        blocking = response["finalisation_blocked"]
        prescription.status = PrescriptionStatus.ALERTED if blocking else PrescriptionStatus.APPROVED
        await PlatformRepository(self.repository.session).create_audit(
            event_type="clinical_review_completed",
            entity_type="prescription",
            entity_id=prescription.id,
            title="Prototype review completed",
            description=f"Review run {response['run_id']} completed for prescription {prescription.id}.",
        )
        await self.repository.commit()
        return response

    async def finalise(self, doctor_id: int, prescription_id: int):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        if prescription.status == PrescriptionStatus.FINALISED:
            raise ClinicalServiceError(409, "Prescription is already finalised")
        if prescription.status == PrescriptionStatus.UNDER_REVIEW:
            raise ClinicalServiceError(409, "Prescription cannot be finalised while review is running")
        if not prescription.last_review_run_id:
            raise ClinicalServiceError(409, "Prescription cannot be finalised before a review completes")

        alerts = await self.repository.list_alerts_for_prescription(prescription.id)
        blocking_open = [
            alert
            for alert in alerts
            if alert.is_blocking and alert.status not in {AlertStatus.RESOLVED, AlertStatus.OVERRIDDEN}
        ]
        if any(alert.recommendation in {"REQUEST_INFORMATION", "ABSTAIN_AND_REFER"} for alert in blocking_open):
            raise ClinicalServiceError(409, "Missing-evidence prototype findings block finalisation")
        if any(alert.severity in {AlertSeverity.HIGH, AlertSeverity.CRITICAL} for alert in blocking_open):
            raise ClinicalServiceError(409, "High-severity prototype alerts must be resolved or overridden before finalisation")

        run_events = await self.repository.get_run_events(prescription.last_review_run_id)
        if any(event.execution_status in {AgentExecutionStatus.FAILED, AgentExecutionStatus.TIMED_OUT} for event in run_events):
            raise ClinicalServiceError(409, "Failed prototype agent review blocks finalisation")

        prescription.status = PrescriptionStatus.FINALISED
        prescription.finalised_at = datetime.now(UTC)
        await PlatformRepository(self.repository.session).create_audit(
            event_type="clinical_prescription_finalised",
            entity_type="prescription",
            entity_id=prescription.id,
            title="Prototype prescription finalised",
            description=f"Prescription {prescription.id} was finalised after prototype review.",
        )
        await PharmacyService(self.repository).ensure_review_for_finalised_prescription(prescription)
        await self.repository.commit()
        return await self.repository.get_prescription(prescription.id)

    async def counterfactuals(self, doctor_id: int, prescription_id: int):
        _doctor, prescription = await self._prescription_for_doctor(doctor_id, prescription_id)
        if not prescription.items:
            raise ClinicalServiceError(409, "Cannot evaluate counterfactuals for an empty prescription")
        medications = await self.repository.list_medications()
        alternatives = {medication.generic_name.lower(): medication for medication in medications}
        paracetamol = alternatives.get("paracetamol")
        if paracetamol is None:
            raise ClinicalServiceError(409, "Prototype paracetamol alternative is not available")
        current_snapshot = self.orchestrator.build_snapshot(prescription)
        current_findings = self._counterfactual_findings(current_snapshot)
        candidates = []
        for item in prescription.items:
            current_medication = str(item.medication.generic_name)
            if current_medication.lower() != "ibuprofen":
                continue
            candidate_items = []
            for snapshot_item in current_snapshot.items:
                candidate = dict(snapshot_item)
                if int(candidate["id"]) == item.id:
                    candidate["medication"] = paracetamol.generic_name
                    candidate["dose"] = "500"
                    candidate["unit"] = "mg"
                    candidate["frequency"] = "Every 6 hours as needed"
                    candidate["duration"] = "3 days"
                    candidate["route"] = "Oral"
                candidate_items.append(candidate)
            candidate_snapshot = current_snapshot.model_copy(update={"items": candidate_items})
            candidate_findings = self._counterfactual_findings(candidate_snapshot)
            current_types = {finding["alert_type"] for finding in current_findings}
            candidate_types = {finding["alert_type"] for finding in candidate_findings}
            removed = sorted(current_types - candidate_types)
            remaining = sorted(candidate_types)
            candidates.append(
                {
                    "prescription_item_id": item.id,
                    "current_medication": current_medication,
                    "candidate_alternative": paracetamol.generic_name,
                    "original_deterministic_findings": current_findings,
                    "counterfactual_deterministic_findings": candidate_findings,
                    "removed_findings": removed,
                    "remaining_findings": remaining,
                    "original_prototype_federated_score": None,
                    "counterfactual_prototype_federated_score": None,
                    "explanation": (
                        "Candidate alternative for clinician review: deterministic re-evaluation removed the "
                        "ibuprofen-specific CKD/warfarin findings." if removed else
                        "Candidate alternative for clinician review: deterministic re-evaluation did not remove every blocking finding."
                    ),
                    "limitations": [
                        "Counterfactuals use deterministic prototype rules only.",
                        "MedX does not recommend, prescribe, or clinically validate medication choices.",
                        "Federated model scores are shown separately when a persisted model version is selected.",
                    ],
                }
            )
        return candidates

    def _ensure_editable(self, prescription) -> None:
        if prescription.status == PrescriptionStatus.FINALISED:
            raise ClinicalServiceError(409, "Finalised prescriptions cannot be edited")
        if prescription.status == PrescriptionStatus.UNDER_REVIEW:
            raise ClinicalServiceError(409, "Prescription cannot be edited while review is running")

    async def _mark_prescription_revised(self, prescription) -> None:
        await self.repository.mark_alerts_superseded(prescription.id)
        prescription.status = PrescriptionStatus.DRAFT
        prescription.last_review_signature = None
        prescription.last_review_run_id = None
        prescription.last_reviewed_at = None

    def _counterfactual_findings(self, snapshot):
        safety = SafetyAgent(phase="initial").run(snapshot, {})
        context = ContextAgent().run(snapshot, {"initial_safety_agent": safety})
        return [
            {
                "alert_type": finding.alert_type,
                "title": finding.title,
                "severity": finding.severity,
                "recommendation": finding.recommendation,
                "blocking": finding.blocking,
            }
            for finding in [*safety.findings, *context.findings]
        ]
