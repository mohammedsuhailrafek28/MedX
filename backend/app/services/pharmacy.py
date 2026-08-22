from __future__ import annotations

from datetime import UTC
from datetime import datetime

from backend.app.agents.learning_agent import LocalLearningEvidenceAgent
from backend.app.models.clinical import AgentEventType
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import LearningEvidenceLabel
from backend.app.models.clinical import LearningEvidenceSourceType
from backend.app.models.clinical import Override
from backend.app.models.clinical import PharmacistDecision
from backend.app.models.clinical import PharmacistReviewStatus
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import UserRole
from backend.app.repositories.clinical import ClinicalRepository
from backend.app.services.clinical_errors import ClinicalServiceError


class PharmacyService:
    def __init__(self, repository: ClinicalRepository):
        self.repository = repository
        self.learning_agent = LocalLearningEvidenceAgent()

    async def _pharmacist(self, pharmacist_id: int):
        pharmacist = await self.repository.get_user(pharmacist_id)
        if pharmacist is None:
            raise ClinicalServiceError(404, "Pharmacist not found")
        if pharmacist.role != UserRole.PHARMACIST:
            raise ClinicalServiceError(403, "Prototype pharmacy workflow requires a pharmacist identity")
        return pharmacist

    async def _review_for_pharmacist(self, pharmacist_id: int, review_id: int):
        pharmacist = await self._pharmacist(pharmacist_id)
        review = await self.repository.get_pharmacist_review(review_id)
        if review is None:
            raise ClinicalServiceError(404, "Pharmacist review not found")
        if review.hospital_id != pharmacist.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        return pharmacist, review

    async def ensure_review_for_finalised_prescription(self, prescription):
        pharmacists = [user for user in await self.repository.list_pharmacists() if user.hospital_id == prescription.hospital_id]
        if not pharmacists:
            raise ClinicalServiceError(409, "No pharmacist is seeded for this prototype hospital")
        active = await self.repository.get_active_pharmacist_review_for_prescription(prescription.id)
        if active is not None:
            return active
        review = await self.repository.create_pharmacist_review(
            prescription_id=prescription.id,
            pharmacist_id=pharmacists[0].id,
            hospital_id=prescription.hospital_id,
            status=PharmacistReviewStatus.CREATED,
            decision=None,
            notes="Queued automatically after doctor finalisation.",
            acknowledgement_reason="",
            started_at=None,
            completed_at=None,
        )
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PHARMACY_REVIEW_CREATED,
            status=AgentExecutionStatus.PENDING,
            actor="pharmacy_router",
            title="Pharmacy review created for finalised prescription.",
            detail="The prescription entered the pharmacist verification queue.",
            payload={"priority": self._priority_for_prescription(prescription), "review_status": review.status.value},
            priority=self._priority_for_prescription(prescription),
        )
        return review

    async def list_queue(self, pharmacist_id: int):
        pharmacist = await self._pharmacist(pharmacist_id)
        reviews = await self.repository.list_pharmacist_reviews_for_hospital(pharmacist.hospital_id)
        queue = []
        categories = {
            "new_reviews": 0,
            "high_risk": 0,
            "doctor_overrides": 0,
            "modification_requested": 0,
            "ready_to_dispense": 0,
            "held": 0,
            "completed": 0,
        }
        for review in reviews:
            prescription = review.prescription
            overrides = [override for alert in prescription.alerts for override in alert.overrides]
            active_alerts = [alert for alert in prescription.alerts if alert.status in {AlertStatus.OPEN, AlertStatus.ACCEPTED, AlertStatus.OVERRIDDEN}]
            highest = max((alert.severity for alert in active_alerts), default=None, key=lambda severity: severity.value if severity else "")
            fallback_used = False
            federated_used = False
            if prescription.last_review_run_id:
                run_events = await self.repository.get_run_events(prescription.last_review_run_id)
                fallback_used = any(bool(event.input_summary.get("fallback_used")) for event in run_events)
                federated_used = any(event.agent_name == "learning_agent" for event in run_events)
            priority = self._priority_for_prescription(prescription)
            queue.append(
                {
                    "review_id": review.id,
                    "prescription_id": prescription.id,
                    "patient_name": prescription.patient.name,
                    "doctor_name": prescription.doctor.name,
                    "medications": [item.medication.generic_name for item in prescription.items],
                    "highest_alert_severity": highest,
                    "doctor_action": "override" if overrides else prescription.status.value.lower(),
                    "override_status": "OVERRIDDEN" if overrides else "NONE",
                    "review_status": review.status,
                    "waiting_since": review.created_at,
                    "federated_evidence_used": federated_used,
                    "fallback_used": fallback_used,
                    "priority": priority,
                }
            )
            if review.status == PharmacistReviewStatus.CREATED:
                categories["new_reviews"] += 1
            if priority == "CRITICAL":
                categories["high_risk"] += 1
            if overrides:
                categories["doctor_overrides"] += 1
            if review.status == PharmacistReviewStatus.MODIFICATION_REQUESTED:
                categories["modification_requested"] += 1
            if review.status == PharmacistReviewStatus.READY_TO_DISPENSE:
                categories["ready_to_dispense"] += 1
            if review.status == PharmacistReviewStatus.HELD:
                categories["held"] += 1
            if review.status == PharmacistReviewStatus.DISPENSED:
                categories["completed"] += 1
        return {"pharmacist": pharmacist, "queue": queue, "categories": categories}

    async def get_review_detail(self, pharmacist_id: int, review_id: int):
        _pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = await self.repository.get_prescription(review.prescription_id)
        if prescription is None:
            raise ClinicalServiceError(404, "Prescription not found")
        patient = await self.repository.get_patient(prescription.patient_id)
        evidence = await self.repository.list_local_learning_evidence_for_prescription(prescription.id)
        run = None
        if prescription.last_review_run_id:
            events = await self.repository.get_run_events(prescription.last_review_run_id)
            alerts = await self.repository.list_current_alerts_for_run(prescription.id, prescription.last_review_run_id)
            run = {
                "run_id": prescription.last_review_run_id,
                "correlation_id": events[0].correlation_id if events else f"rx_{prescription.id}",
                "prescription_id": prescription.id,
                "events": events,
                "alerts": alerts,
                "prototype_label": "Simulated prototype trace. Not for clinical use.",
            }
        return {
            "review": review,
            "prescription": prescription,
            "patient": {
                "id": patient.id,
                "hospital_id": patient.hospital_id,
                "medical_record_number": patient.medical_record_number,
                "name": patient.name,
                "age": patient.age,
                "sex": patient.sex,
                "diagnoses": patient.diagnoses,
                "allergies": patient.allergies,
                "relevant_labs": patient.relevant_labs,
                "active_medications": patient.active_medications,
                "created_at": patient.created_at,
                "hospital": patient.hospital,
                "existing_prescriptions": [],
            },
            "alerts": prescription.alerts,
            "doctor_overrides": [override for alert in prescription.alerts for override in alert.overrides],
            "agent_run": run,
            "interventions": review.interventions,
            "near_misses": review.near_misses,
            "local_learning_evidence": evidence,
        }

    async def start_review(self, pharmacist_id: int, review_id: int):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        if review.status not in {PharmacistReviewStatus.CREATED, PharmacistReviewStatus.HELD}:
            raise ClinicalServiceError(409, "Pharmacy review cannot be started from the current state")
        review.status = PharmacistReviewStatus.ACTIVE
        review.started_at = review.started_at or datetime.now(UTC)
        prescription = review.prescription
        prescription.status = PrescriptionStatus.PHARMACY_REVIEW
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PHARMACY_REVIEW_STARTED,
            status=AgentExecutionStatus.RUNNING,
            actor=pharmacist.name,
            title="Pharmacist started the verification review.",
            detail="The prescription is actively being reviewed by pharmacy.",
            payload={"review_status": review.status.value},
            priority=self._priority_for_prescription(prescription),
        )
        await self.repository.commit()
        return review, prescription

    async def approve(self, pharmacist_id: int, review_id: int, *, notes: str, acknowledgement_reason: str):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        self._require_active_review(review)
        self._ensure_no_unresolved_critical_alerts(prescription)
        self._ensure_acknowledgement_if_needed(prescription, acknowledgement_reason)
        review.status = PharmacistReviewStatus.APPROVED
        review.decision = PharmacistDecision.APPROVE
        review.notes = notes
        review.acknowledgement_reason = acknowledgement_reason.strip()
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PHARMACY_REVIEW_APPROVED,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Pharmacist approved the prescription for next-stage dispensing preparation.",
            detail=notes or "Prototype pharmacist approval recorded.",
            payload={"acknowledgement_reason": review.acknowledgement_reason},
            priority=self._priority_for_prescription(prescription),
        )
        await self.repository.commit()
        return review, prescription

    async def hold(self, pharmacist_id: int, review_id: int, *, reason: str, notes: str, alert_id: int | None):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        if review.status not in {PharmacistReviewStatus.CREATED, PharmacistReviewStatus.ACTIVE, PharmacistReviewStatus.APPROVED}:
            raise ClinicalServiceError(409, "Pharmacy hold is not allowed from the current state")
        if not reason.strip():
            raise ClinicalServiceError(422, "Hold reason is required")
        review.status = PharmacistReviewStatus.HELD
        review.decision = PharmacistDecision.HOLD
        review.notes = notes or reason.strip()
        prescription.status = PrescriptionStatus.PHARMACY_HELD
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PHARMACY_REVIEW_HELD,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Pharmacist held the prescription.",
            detail=reason.strip(),
            payload={"notes": notes, "alert_id": alert_id},
            priority=self._priority_for_prescription(prescription),
        )
        await self.repository.commit()
        return review, prescription

    async def request_modification(
        self,
        pharmacist_id: int,
        review_id: int,
        *,
        reason_code: str,
        requested_change: str,
        notes: str,
        alert_id: int | None,
        intervention_id: int | None,
    ):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        self._require_active_review(review)
        if not reason_code.strip():
            raise ClinicalServiceError(422, "Modification reason code is required")
        if not requested_change.strip():
            raise ClinicalServiceError(422, "Requested change is required")
        if intervention_id is None:
            raise ClinicalServiceError(422, "A related pharmacist intervention is required before requesting modification")
        review.status = PharmacistReviewStatus.MODIFICATION_REQUESTED
        review.decision = PharmacistDecision.REQUEST_MODIFICATION
        review.notes = notes or requested_change.strip()
        review.completed_at = datetime.now(UTC)
        prescription.status = PrescriptionStatus.MODIFICATION_REQUESTED
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.MODIFICATION_REQUESTED,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Pharmacist requested doctor modification.",
            detail=requested_change.strip(),
            payload={
                "reason_code": reason_code.strip(),
                "notes": notes,
                "alert_id": alert_id,
                "intervention_id": intervention_id,
                "doctor_id": prescription.doctor_id,
            },
            priority=self._priority_for_prescription(prescription),
        )
        await self.repository.commit()
        return review, prescription

    async def record_intervention(self, pharmacist_id: int, review_id: int, payload: dict[str, object]):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        self._require_review_access_for_recording(review)
        existing = await self.repository.get_matching_intervention(
            review.id,
            reason_code=str(payload["reason_code"]),
            description=str(payload["description"]),
            intervention_type=payload["intervention_type"],
        )
        if existing is not None:
            return existing, await self.repository.list_local_learning_evidence_for_prescription(prescription.id)
        intervention = await self.repository.create_pharmacist_intervention(
            pharmacist_review_id=review.id,
            prescription_id=prescription.id,
            alert_id=payload.get("alert_id"),
            intervention_type=payload["intervention_type"],
            severity=payload["severity"],
            reason_code=str(payload["reason_code"]).strip(),
            description=str(payload["description"]).strip(),
            recommended_change=str(payload.get("recommended_change", "")).strip(),
            doctor_contacted=bool(payload.get("doctor_contacted", False)),
            accepted_by_doctor=payload.get("accepted_by_doctor"),
        )
        evidence = await self.repository.create_local_learning_evidence(
            **self.learning_agent.build_from_review(
                prescription=prescription,
                source_type=LearningEvidenceSourceType.INTERVENTION,
                source_id=intervention.id,
                pharmacist_action="hold_and_request_modification"
                if prescription.status == PrescriptionStatus.MODIFICATION_REQUESTED
                else "intervention_recorded",
                alert_type=self._alert_type_for_id(prescription, intervention.alert_id),
                risk_features=[str(intervention.intervention_type.value).lower()],
            )
        )
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PHARMACIST_INTERVENTION_RECORDED,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Pharmacist intervention recorded.",
            detail=intervention.description,
            payload={"intervention_id": intervention.id, "reason_code": intervention.reason_code},
            priority=self._priority_for_prescription(prescription),
        )
        await self._record_learning_event(review, prescription, evidence)
        await self.repository.commit()
        return intervention, [evidence]

    async def record_near_miss(self, pharmacist_id: int, review_id: int, payload: dict[str, object]):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        self._require_review_access_for_recording(review)
        existing = await self.repository.get_matching_near_miss(
            review.id,
            event_type=str(payload["event_type"]),
            description=str(payload["description"]),
            potential_harm=str(payload["potential_harm"]),
        )
        if existing is not None:
            return existing, await self.repository.list_local_learning_evidence_for_prescription(prescription.id)
        near_miss = await self.repository.create_near_miss(
            hospital_id=prescription.hospital_id,
            patient_id=prescription.patient_id,
            prescription_id=prescription.id,
            pharmacist_review_id=review.id,
            alert_id=payload.get("alert_id"),
            event_type=str(payload["event_type"]).strip(),
            severity=payload["severity"],
            detection_source=payload["detection_source"],
            description=str(payload["description"]).strip(),
            potential_harm=str(payload["potential_harm"]).strip(),
            prevented_action=str(payload["prevented_action"]).strip(),
            contributing_factors=list(payload.get("contributing_factors", [])),
            outcome_status=payload["outcome_status"],
            learning_status="RECORDED",
        )
        evidence = await self.repository.create_local_learning_evidence(
            **self.learning_agent.build_from_review(
                prescription=prescription,
                source_type=LearningEvidenceSourceType.NEAR_MISS,
                source_id=near_miss.id,
                pharmacist_action="near_miss_recorded",
                alert_type=self._alert_type_for_id(prescription, near_miss.alert_id),
                near_miss_label=True,
                outcome_label=LearningEvidenceLabel.PREVENTED_HARMFUL_PATTERN
                if str(near_miss.outcome_status.value) == "HARM_PREVENTED"
                else LearningEvidenceLabel.UNRESOLVED_EVENT,
                risk_features=[entry.lower() for entry in near_miss.contributing_factors],
            )
        )
        await self.repository.upsert_stage8_lineage(
            evidence_id=evidence.id,
            hospital_id=prescription.hospital_id,
            near_miss_id=near_miss.id,
            audit_correlation_id=f"rx_{prescription.id}_pharmacy_{review.id}",
        )
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.NEAR_MISS_RECORDED,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Pharmacist near miss recorded.",
            detail=near_miss.description,
            payload={"near_miss_id": near_miss.id, "outcome_status": near_miss.outcome_status.value},
            priority="CRITICAL" if near_miss.severity in {AlertSeverity.HIGH, AlertSeverity.CRITICAL} else "HIGH",
        )
        await self._record_learning_event(review, prescription, evidence)
        await self.repository.commit()
        return near_miss, [evidence]

    async def ready_to_dispense(self, pharmacist_id: int, review_id: int, *, notes: str, acknowledgement_reason: str):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        if review.status not in {PharmacistReviewStatus.ACTIVE, PharmacistReviewStatus.APPROVED, PharmacistReviewStatus.HELD}:
            raise ClinicalServiceError(409, "Prescription is not ready for the ready-to-dispense transition")
        self._ensure_no_unresolved_critical_alerts(prescription)
        self._ensure_acknowledgement_if_needed(prescription, acknowledgement_reason)
        review.status = PharmacistReviewStatus.READY_TO_DISPENSE
        review.decision = PharmacistDecision.READY_TO_DISPENSE
        review.notes = notes
        review.acknowledgement_reason = acknowledgement_reason.strip()
        prescription.status = PrescriptionStatus.READY_TO_DISPENSE
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PRESCRIPTION_READY_TO_DISPENSE,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Prescription marked ready to dispense.",
            detail=notes or "Prototype ready-to-dispense step recorded.",
            payload={"acknowledgement_reason": review.acknowledgement_reason},
            priority=self._priority_for_prescription(prescription),
        )
        await self.repository.commit()
        return review, prescription

    async def dispense(self, pharmacist_id: int, review_id: int, *, notes: str, acknowledgement_reason: str):
        pharmacist, review = await self._review_for_pharmacist(pharmacist_id, review_id)
        prescription = review.prescription
        if review.status == PharmacistReviewStatus.DISPENSED or prescription.status == PrescriptionStatus.DISPENSED:
            raise ClinicalServiceError(409, "Prescription has already been dispensed")
        if review.status != PharmacistReviewStatus.READY_TO_DISPENSE or prescription.status != PrescriptionStatus.READY_TO_DISPENSE:
            raise ClinicalServiceError(409, "Prescription must be ready to dispense before it can be dispensed")
        self._ensure_no_unresolved_critical_alerts(prescription)
        self._ensure_acknowledgement_if_needed(prescription, acknowledgement_reason or review.acknowledgement_reason)
        review.status = PharmacistReviewStatus.DISPENSED
        review.decision = PharmacistDecision.DISPENSE
        review.notes = notes
        review.completed_at = datetime.now(UTC)
        prescription.status = PrescriptionStatus.DISPENSED
        evidence = await self.repository.create_local_learning_evidence(
            **self.learning_agent.build_from_review(
                prescription=prescription,
                source_type=LearningEvidenceSourceType.DISPENSE,
                source_id=review.id,
                pharmacist_action="dispense",
                outcome_label=LearningEvidenceLabel.LOW_VALUE_ALERT,
            )
        )
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.PRESCRIPTION_DISPENSED,
            status=AgentExecutionStatus.COMPLETED,
            actor=pharmacist.name,
            title="Prescription dispensed by pharmacy.",
            detail=notes or "Prototype dispense action recorded.",
            payload={"acknowledgement_reason": acknowledgement_reason or review.acknowledgement_reason},
            priority="ROUTINE",
        )
        await self._record_learning_event(review, prescription, evidence)
        await self.repository.commit()
        return review, prescription

    async def list_local_evidence(self, pharmacist_id: int):
        pharmacist = await self._pharmacist(pharmacist_id)
        return await self.repository.list_local_learning_evidence(pharmacist.hospital_id)

    async def audit_timeline(self, pharmacist_id: int, prescription_id: int):
        pharmacist = await self._pharmacist(pharmacist_id)
        prescription = await self.repository.get_prescription(prescription_id)
        if prescription is None:
            raise ClinicalServiceError(404, "Prescription not found")
        if prescription.hospital_id != pharmacist.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        events = [
            {
                "timestamp": prescription.created_at,
                "event_type": "PRESCRIPTION_CREATED",
                "actor": prescription.doctor.name,
                "status": prescription.status.value,
                "title": "Prescription created",
                "detail": prescription.clinical_notes or "Prototype prescription created.",
                "run_id": None,
                "priority": "ROUTINE",
            }
        ]
        run_events = await self.repository.list_agent_events(prescription_id=prescription.id)
        events.extend(
            {
                "timestamp": event.completed_at or event.created_at,
                "event_type": event.event_type.value,
                "actor": event.agent_name,
                "status": event.execution_status.value,
                "title": event.event_type.value.replace("_", " "),
                "detail": event.decision or event.observation,
                "run_id": event.run_id,
                "priority": event.input_summary.get("priority", "HIGH" if "SAFETY" in event.event_type.value else "ROUTINE"),
            }
            for event in run_events
        )
        for alert in prescription.alerts:
            for override in alert.overrides:
                events.append(
                    {
                        "timestamp": override.created_at,
                        "event_type": "DOCTOR_OVERRIDE",
                        "actor": prescription.doctor.name,
                        "status": override.decision.value,
                        "title": "Doctor override recorded",
                        "detail": override.reason_text,
                        "run_id": None,
                        "priority": "HIGH",
                    }
                )
        for review in prescription.pharmacist_reviews:
            events.append(
                {
                    "timestamp": review.created_at,
                    "event_type": "PHARMACY_REVIEW",
                    "actor": review.pharmacist.name if review.pharmacist else "Pharmacy",
                    "status": review.status.value,
                    "title": "Pharmacy review lifecycle",
                    "detail": review.notes or review.status.value,
                    "run_id": None,
                    "priority": self._priority_for_prescription(prescription),
                }
            )
            for intervention in review.interventions:
                events.append(
                    {
                        "timestamp": intervention.created_at,
                        "event_type": "PHARMACIST_INTERVENTION",
                        "actor": review.pharmacist.name if review.pharmacist else "Pharmacy",
                        "status": intervention.intervention_type.value,
                        "title": "Pharmacist intervention recorded",
                        "detail": intervention.description,
                        "run_id": None,
                        "priority": "HIGH" if intervention.severity in {AlertSeverity.HIGH, AlertSeverity.CRITICAL} else "ROUTINE",
                    }
                )
            for near_miss in review.near_misses:
                events.append(
                    {
                        "timestamp": near_miss.created_at,
                        "event_type": "NEAR_MISS",
                        "actor": review.pharmacist.name if review.pharmacist else "Pharmacy",
                        "status": near_miss.outcome_status.value,
                        "title": "Near miss recorded",
                        "detail": near_miss.description,
                        "run_id": None,
                        "priority": "CRITICAL" if near_miss.severity in {AlertSeverity.HIGH, AlertSeverity.CRITICAL} else "HIGH",
                    }
                )
        for evidence in prescription.learning_evidence:
            events.append(
                {
                    "timestamp": evidence.created_at,
                    "event_type": "LOCAL_LEARNING_EVIDENCE",
                    "actor": "learning_agent",
                    "status": evidence.outcome_label.value,
                    "title": "Local learning evidence created",
                    "detail": evidence.pharmacist_action,
                    "run_id": None,
                    "priority": "ROUTINE",
                }
            )
        events.sort(key=lambda entry: entry["timestamp"])
        return {"prescription_id": prescription.id, "events": events}

    def _priority_for_prescription(self, prescription) -> str:
        active = [alert for alert in prescription.alerts if alert.status in {AlertStatus.OPEN, AlertStatus.ACCEPTED, AlertStatus.OVERRIDDEN}]
        if any(alert.severity == AlertSeverity.CRITICAL for alert in active):
            return "CRITICAL"
        if any(alert.severity == AlertSeverity.HIGH for alert in active):
            return "HIGH"
        if any(alert.status == AlertStatus.OVERRIDDEN for alert in active):
            return "HIGH"
        return "ROUTINE"

    def _ensure_no_unresolved_critical_alerts(self, prescription) -> None:
        blockers = [
            alert
            for alert in prescription.alerts
            if alert.status != AlertStatus.RESOLVED and alert.severity == AlertSeverity.CRITICAL
        ]
        if blockers:
            raise ClinicalServiceError(409, "Critical unresolved alerts block pharmacist approval or dispensing")

    def _ensure_acknowledgement_if_needed(self, prescription, acknowledgement_reason: str) -> None:
        overridden_high_risk = [
            alert
            for alert in prescription.alerts
            if alert.status == AlertStatus.OVERRIDDEN and alert.severity in {AlertSeverity.HIGH, AlertSeverity.CRITICAL}
        ]
        if overridden_high_risk and not acknowledgement_reason.strip():
            raise ClinicalServiceError(409, "High-risk overridden alerts require explicit pharmacist acknowledgement")

    def _require_active_review(self, review) -> None:
        if review.status not in {PharmacistReviewStatus.ACTIVE, PharmacistReviewStatus.CREATED, PharmacistReviewStatus.APPROVED}:
            raise ClinicalServiceError(409, "Pharmacist action is not allowed from the current review state")

    def _require_review_access_for_recording(self, review) -> None:
        if review.status not in {
            PharmacistReviewStatus.CREATED,
            PharmacistReviewStatus.ACTIVE,
            PharmacistReviewStatus.APPROVED,
            PharmacistReviewStatus.HELD,
            PharmacistReviewStatus.MODIFICATION_REQUESTED,
            PharmacistReviewStatus.READY_TO_DISPENSE,
        }:
            raise ClinicalServiceError(409, "This pharmacy review is closed and cannot record new safety actions")

    def _alert_type_for_id(self, prescription, alert_id: int | None) -> str:
        if alert_id is None:
            return ""
        match = next((alert.alert_type for alert in prescription.alerts if alert.id == alert_id), "")
        return match

    async def _record_learning_event(self, review, prescription, evidence) -> None:
        await self._record_event(
            review=review,
            prescription=prescription,
            event_type=AgentEventType.LOCAL_LEARNING_EVIDENCE_CREATED,
            status=AgentExecutionStatus.COMPLETED,
            actor="learning_agent",
            title="Structured local learning evidence created.",
            detail=evidence.outcome_label.value,
            payload={"evidence_id": evidence.id, "source_type": evidence.source_type.value},
            priority="ROUTINE",
        )

    async def _record_event(
        self,
        *,
        review,
        prescription,
        event_type: AgentEventType,
        status: AgentExecutionStatus,
        actor: str,
        title: str,
        detail: str,
        payload: dict[str, object],
        priority: str,
    ) -> None:
        await self.repository.create_agent_event(
            run_id=f"pharmacy_review_{review.id}",
            correlation_id=f"rx_{prescription.id}_pharmacy_{review.id}",
            parent_event_id=None,
            prescription_id=prescription.id,
            hospital_id=prescription.hospital_id,
            agent_name=actor.lower().replace(" ", "_"),
            event_type=event_type,
            execution_status=status,
            review_signature=prescription.last_review_signature,
            input_summary={
                "review_id": review.id,
                "sender": actor,
                "receiver": prescription.doctor.name,
                "priority": priority,
                **payload,
            },
            observation=title,
            decision=detail,
            action=event_type.value,
            explanation="Prototype pharmacy workflow event. Not for clinical use.",
            confidence=1.0,
            evidence_references=[{"type": "prototype_pharmacy", "label": title}],
            started_at=datetime.now(UTC),
            completed_at=datetime.now(UTC),
        )
