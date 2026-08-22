from __future__ import annotations

import asyncio
import json
import sys
from datetime import datetime, UTC
from pathlib import Path

from sqlalchemy import select

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.db import get_session_factory
from backend.app.models.clinical import AgentEvent
from backend.app.models.clinical import AgentEventType
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import ClinicalAlert
from backend.app.models.clinical import Hospital
from backend.app.models.clinical import LearningEvidenceLabel
from backend.app.models.clinical import LearningEvidenceSourceType
from backend.app.models.clinical import LocalLearningEvidence
from backend.app.models.clinical import Medication
from backend.app.models.clinical import NearMiss
from backend.app.models.clinical import NearMissDetectionSource
from backend.app.models.clinical import NearMissOutcomeStatus
from backend.app.models.clinical import Override
from backend.app.models.clinical import OverrideDecision
from backend.app.models.clinical import Patient
from backend.app.models.clinical import PharmacistDecision
from backend.app.models.clinical import PharmacistIntervention
from backend.app.models.clinical import PharmacistReview
from backend.app.models.clinical import PharmacistReviewStatus
from backend.app.models.clinical import Prescription
from backend.app.models.clinical import PrescriptionItem
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import Stage8EvidenceLineage
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole
from backend.app.models.clinical import InterventionType


async def get_or_create(session, model, lookup: dict[str, object], defaults: dict[str, object] | None = None):
    result = await session.execute(select(model).filter_by(**lookup))
    instance = result.scalar_one_or_none()
    if instance is not None:
        return instance, False

    payload = dict(lookup)
    if defaults:
        payload.update(defaults)
    instance = model(**payload)
    session.add(instance)
    await session.flush()
    return instance, True


async def seed() -> dict[str, int]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        stage4_hospitals_created = 0
        stage4_users_created = 0
        stage4_patients_created = 0
        stage4_prescriptions_created = 0
        stage4_items_created = 0
        stage4_local_evidence_created = 0

        hospital, hospital_created = await get_or_create(
            session,
            Hospital,
            {"code": "MEDX-CHN-001"},
            {
                "name": "MedX Apollo Clinical Sandbox",
                "region": "Chennai",
                "formulary_profile": {
                    "prototype_label": "Simulated prototype formulary",
                    "preferred_analgesic_for_ckd": "Paracetamol",
                    "federated_evidence_status": "Simulated Stage 1 placeholder",
                },
            },
        )

        doctor, doctor_created = await get_or_create(
            session,
            User,
            {"email": "anika.rao@medx-demo.local"},
            {"hospital_id": hospital.id, "name": "Dr. Anika Rao", "role": UserRole.DOCTOR},
        )

        pharmacist, pharmacist_created = await get_or_create(
            session,
            User,
            {"email": "priya.menon@medx-demo.local"},
            {"hospital_id": hospital.id, "name": "Priya Menon", "role": UserRole.PHARMACIST},
        )

        meera, meera_created = await get_or_create(
            session,
            Patient,
            {"hospital_id": hospital.id, "medical_record_number": "MRN-MEDX-1001"},
            {
                "name": "Meera Krishnan",
                "age": 68,
                "sex": "F",
                "diagnoses": ["Chronic kidney disease", "Hypertension"],
                "allergies": [{"substance": "None relevant", "reaction": "No known allergy in scenario"}],
                "relevant_labs": [
                    {"name": "eGFR", "value": "38 mL/min/1.73m2", "label": "Reduced kidney function", "simulated": True},
                    {"name": "INR", "value": "2.6", "label": "Therapeutic warfarin monitoring", "simulated": True},
                ],
                "active_medications": [
                    {"name": "Warfarin", "dose": "5 mg", "frequency": "Once daily", "simulated": True}
                ],
            },
        )

        arjun, arjun_created = await get_or_create(
            session,
            Patient,
            {"hospital_id": hospital.id, "medical_record_number": "MRN-MEDX-1002"},
            {
                "name": "Arjun Patel",
                "age": 44,
                "sex": "M",
                "diagnoses": ["Type 2 diabetes"],
                "allergies": [{"substance": "Amoxicillin", "reaction": "Urticarial rash", "simulated": True}],
                "relevant_labs": [{"name": "HbA1c", "value": "7.4%", "simulated": True}],
                "active_medications": [{"name": "Metformin", "dose": "500 mg", "frequency": "Twice daily", "simulated": True}],
            },
        )

        medications = [
            (
                {"generic_name": "Warfarin"},
                {
                    "brand_name": "Warfarin",
                    "dosage_form": "Tablet",
                    "strength": "5 mg",
                    "interaction_tags": ["anticoagulant", "bleeding-risk"],
                    "contraindication_tags": ["active-major-bleeding"],
                },
            ),
            (
                {"generic_name": "Ibuprofen"},
                {
                    "brand_name": "Brufen",
                    "dosage_form": "Tablet",
                    "strength": "400 mg",
                    "interaction_tags": ["nsaid", "renal-risk", "warfarin-bleeding-risk"],
                    "contraindication_tags": ["advanced-kidney-disease"],
                },
            ),
            (
                {"generic_name": "Paracetamol"},
                {
                    "brand_name": "Crocin",
                    "dosage_form": "Tablet",
                    "strength": "500 mg",
                    "interaction_tags": ["local-protocol-alternative"],
                    "contraindication_tags": [],
                },
            ),
            (
                {"generic_name": "Amoxicillin"},
                {
                    "brand_name": "Mox",
                    "dosage_form": "Capsule",
                    "strength": "500 mg",
                    "interaction_tags": ["beta-lactam"],
                    "contraindication_tags": ["documented-penicillin-allergy"],
                },
            ),
        ]

        medication_records: dict[str, Medication] = {}
        medication_creations = 0
        for lookup, defaults in medications:
            medication, created = await get_or_create(session, Medication, lookup, defaults)
            medication_records[lookup["generic_name"]] = medication
            medication_creations += int(created)

        federation_admin, federation_admin_created = await get_or_create(
            session,
            User,
            {"email": "federation.admin@medx-demo.local"},
            {"hospital_id": hospital.id, "name": "Nisha Varadan", "role": UserRole.FEDERATION_ADMIN},
        )
        stage4_users_created += int(federation_admin_created)

        prescription, prescription_created = await get_or_create(
            session,
            Prescription,
            {"patient_id": meera.id, "doctor_id": doctor.id, "clinical_notes": "Stage 1 simulated medication safety draft"},
            {"hospital_id": hospital.id, "status": PrescriptionStatus.DRAFT},
        )

        item, item_created = await get_or_create(
            session,
            PrescriptionItem,
            {"prescription_id": prescription.id, "medication_id": medication_records["Ibuprofen"].id},
            {
                "dose": "400",
                "unit": "mg",
                "frequency": "Every 8 hours",
                "duration": "5 days",
                "route": "Oral",
                "instructions": "Simulated prototype order for pain relief.",
            },
        )

        renal_alert, renal_alert_created = await get_or_create(
            session,
            ClinicalAlert,
            {"prescription_id": prescription.id, "alert_type": "renal_and_bleeding_risk"},
            {
                "prescription_item_id": item.id,
                "severity": AlertSeverity.HIGH,
                "title": "Ibuprofen may increase renal and bleeding risk",
                "technical_reason": (
                    "Simulated prototype data detected NSAID exposure in a patient with reduced eGFR and concurrent "
                    "warfarin use."
                ),
                "clinician_explanation": (
                    "This patient has reduced kidney function and is taking warfarin. Ibuprofen may increase renal "
                    "and bleeding risk. Simulated local protocol suggests paracetamol as a safer alternative."
                ),
                "recommendation": "ESCALATE",
                "confidence": 0.92,
                "decision": None,
                "evidence_source": [
                    {"label": "Simulated prototype local rule", "type": "local", "validated": False},
                    {"label": "Simulated federated evidence placeholder", "type": "federated", "validated": False},
                ],
                "status": AlertStatus.OPEN,
            },
        )

        missing_evidence_alert, missing_alert_created = await get_or_create(
            session,
            ClinicalAlert,
            {"prescription_id": prescription.id, "alert_type": "missing_recent_renal_confirmation"},
            {
                "prescription_item_id": item.id,
                "severity": AlertSeverity.MEDIUM,
                "title": "Recent renal confirmation requested before closing alert",
                "technical_reason": (
                    "Simulated federated safe-abstention placeholder indicates recent renal evidence may be incomplete "
                    "for confident recommendation closure."
                ),
                "clinician_explanation": (
                    "Prototype agents should later request more information when evidence is incomplete. This seeded "
                    "alert exists to drive that abstain-or-request-information path."
                ),
                "recommendation": "REQUEST_INFORMATION",
                "confidence": 0.67,
                "decision": None,
                "evidence_source": [
                    {"label": "Simulated evidence gap signal", "type": "federated", "validated": False}
                ],
                "status": AlertStatus.OPEN,
            },
        )

        root_event, root_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_meera_ibuprofen_demo", "event_type": AgentEventType.PRESCRIPTION_SUBMITTED},
            {
                "correlation_id": "case_meera_ibuprofen_demo",
                "parent_event_id": None,
                "hospital_id": hospital.id,
                "agent_name": "agent_orchestrator",
                "execution_status": AgentExecutionStatus.COMPLETED,
                "input_summary": {"prescription_id": prescription.id, "patient": meera.name, "simulated": True},
                "observation": "Prescription submitted for deterministic Stage 1 medication safety review.",
                "decision": "Start simulated multi-agent review.",
                "action": "Dispatch placeholder agent sequence.",
                "explanation": "Prototype event only. No live clinical reasoning or federated intelligence is occurring.",
                "confidence": 1.0,
                "evidence_references": [{"label": "Stage 1 demo seed", "type": "prototype"}],
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        _, safety_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_meera_ibuprofen_demo", "event_type": AgentEventType.SAFETY_ASSESSMENT_COMPLETED},
            {
                "correlation_id": "case_meera_ibuprofen_demo",
                "parent_event_id": root_event.id,
                "hospital_id": hospital.id,
                "agent_name": "safety_agent",
                "execution_status": AgentExecutionStatus.COMPLETED,
                "input_summary": {"prescription_item_id": item.id, "medication": "Ibuprofen", "simulated": True},
                "observation": "Reduced kidney function plus warfarin detected in simulated patient context.",
                "decision": "ESCALATE",
                "action": "Create high-severity alert placeholder.",
                "explanation": "Synthetic demo trace only. Recommendation is not a real clinical directive.",
                "confidence": 0.92,
                "evidence_references": renal_alert.evidence_source,
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        _, gap_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_meera_ibuprofen_demo", "event_type": AgentEventType.REQUEST_INFORMATION},
            {
                "correlation_id": "case_meera_ibuprofen_demo",
                "parent_event_id": root_event.id,
                "hospital_id": hospital.id,
                "agent_name": "learning_agent",
                "execution_status": AgentExecutionStatus.ABSTAINED,
                "input_summary": {"patient_id": meera.id, "stale_signal": "renal_confirmation", "simulated": True},
                "observation": "Simulated prototype evidence gap identified.",
                "decision": "REQUEST_INFORMATION",
                "action": "Hold confident closure until additional evidence is available.",
                "explanation": "Placeholder for future federated safe-abstention behavior. No real federated retrieval occurred.",
                "confidence": 0.67,
                "evidence_references": missing_evidence_alert.evidence_source,
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        await session.commit()

        routine_prescription, routine_prescription_created = await get_or_create(
            session,
            Prescription,
            {"patient_id": arjun.id, "doctor_id": doctor.id, "clinical_notes": "Stage 3 seeded routine pharmacy review"},
            {
                "hospital_id": hospital.id,
                "status": PrescriptionStatus.READY_TO_DISPENSE,
                "last_review_signature": "seed-stage3-routine-signature",
                "last_review_run_id": "run_stage3_routine_review",
                "last_reviewed_at": datetime.now(UTC),
                "finalised_at": datetime.now(UTC),
            },
        )

        routine_item, routine_item_created = await get_or_create(
            session,
            PrescriptionItem,
            {"prescription_id": routine_prescription.id, "medication_id": medication_records["Paracetamol"].id},
            {
                "dose": "500",
                "unit": "mg",
                "frequency": "Every 6 hours as needed",
                "duration": "3 days",
                "route": "Oral",
                "instructions": "Synthetic low-risk routine analgesic order.",
            },
        )

        routine_review, routine_review_created = await get_or_create(
            session,
            PharmacistReview,
            {"prescription_id": routine_prescription.id, "pharmacist_id": pharmacist.id},
            {
                "hospital_id": hospital.id,
                "status": PharmacistReviewStatus.READY_TO_DISPENSE,
                "decision": PharmacistDecision.READY_TO_DISPENSE,
                "notes": "Seeded routine prescription ready for pharmacy dispensing.",
                "acknowledgement_reason": "Routine low-risk pharmacy confirmation.",
                "started_at": datetime.now(UTC),
                "completed_at": None,
            },
        )

        override_prescription, override_prescription_created = await get_or_create(
            session,
            Prescription,
            {"patient_id": meera.id, "doctor_id": doctor.id, "clinical_notes": "Stage 3 seeded dangerous override pharmacy path"},
            {
                "hospital_id": hospital.id,
                "status": PrescriptionStatus.FINALISED,
                "last_review_signature": "seed-stage3-override-signature",
                "last_review_run_id": "run_stage3_meera_override",
                "last_reviewed_at": datetime.now(UTC),
                "finalised_at": datetime.now(UTC),
            },
        )

        override_item, override_item_created = await get_or_create(
            session,
            PrescriptionItem,
            {"prescription_id": override_prescription.id, "medication_id": medication_records["Ibuprofen"].id},
            {
                "dose": "400",
                "unit": "mg",
                "frequency": "Every 8 hours",
                "duration": "5 days",
                "route": "Oral",
                "instructions": "Synthetic dangerous override path for pharmacist near-miss demo.",
            },
        )

        override_alert, override_alert_created = await get_or_create(
            session,
            ClinicalAlert,
            {"prescription_id": override_prescription.id, "alert_type": "renal_and_bleeding_risk"},
            {
                "prescription_item_id": override_item.id,
                "severity": AlertSeverity.HIGH,
                "title": "Ibuprofen may increase renal and bleeding risk",
                "technical_reason": "Synthetic Stage 3 override scenario for chronic kidney disease plus warfarin.",
                "clinician_explanation": "Seeded dangerous override path for pharmacist escalation and near-miss learning.",
                "recommendation": "ESCALATE",
                "confidence": 0.96,
                "decision": "doctor_override",
                "review_run_id": "run_stage3_meera_override",
                "is_blocking": True,
                "evidence_source": [
                    {"label": "Simulated prototype local rule", "type": "local", "validated": False},
                    {"label": "Simulated federated evidence placeholder", "type": "federated", "validated": False},
                ],
                "status": AlertStatus.OVERRIDDEN,
            },
        )

        override_review, override_review_created = await get_or_create(
            session,
            PharmacistReview,
            {"prescription_id": override_prescription.id, "pharmacist_id": pharmacist.id},
            {
                "hospital_id": hospital.id,
                "status": PharmacistReviewStatus.CREATED,
                "decision": None,
                "notes": "Seeded pharmacist queue item for dangerous doctor override.",
                "acknowledgement_reason": "",
                "started_at": None,
                "completed_at": None,
            },
        )

        override_record, override_record_created = await get_or_create(
            session,
            Override,
            {"alert_id": override_alert.id, "doctor_id": doctor.id},
            {
                "decision": OverrideDecision.CONTINUE_WITH_OVERRIDE,
                "reason_code": "seeded_dangerous_override",
                "reason_text": "Synthetic Stage 3 override for pharmacist escalation and near-miss review.",
            },
        )

        historical_prescription, historical_prescription_created = await get_or_create(
            session,
            Prescription,
            {"patient_id": meera.id, "doctor_id": doctor.id, "clinical_notes": "Stage 3 seeded historical pharmacist near miss"},
            {
                "hospital_id": hospital.id,
                "status": PrescriptionStatus.MODIFICATION_REQUESTED,
                "last_review_signature": "seed-stage3-historical-signature",
                "last_review_run_id": "run_stage3_meera_historical_near_miss",
                "last_reviewed_at": datetime.now(UTC),
                "finalised_at": datetime.now(UTC),
            },
        )

        historical_item, historical_item_created = await get_or_create(
            session,
            PrescriptionItem,
            {"prescription_id": historical_prescription.id, "medication_id": medication_records["Ibuprofen"].id},
            {
                "dose": "400",
                "unit": "mg",
                "frequency": "Every 8 hours",
                "duration": "5 days",
                "route": "Oral",
                "instructions": "Synthetic historical near-miss record for Stage 3 dashboards.",
            },
        )

        historical_alert, historical_alert_created = await get_or_create(
            session,
            ClinicalAlert,
            {"prescription_id": historical_prescription.id, "alert_type": "renal_and_bleeding_risk"},
            {
                "prescription_item_id": historical_item.id,
                "severity": AlertSeverity.HIGH,
                "title": "Ibuprofen may increase renal and bleeding risk",
                "technical_reason": "Synthetic historical near-miss scenario for Stage 3 learning evidence.",
                "clinician_explanation": "Historical pharmacist-caught dangerous override retained for dashboard and audit history.",
                "recommendation": "ESCALATE",
                "confidence": 0.96,
                "decision": "doctor_override",
                "review_run_id": "run_stage3_meera_historical_near_miss",
                "is_blocking": True,
                "evidence_source": [
                    {"label": "Simulated prototype local rule", "type": "local", "validated": False},
                    {"label": "Simulated federated evidence placeholder", "type": "federated", "validated": False},
                ],
                "status": AlertStatus.OVERRIDDEN,
            },
        )

        historical_review, historical_review_created = await get_or_create(
            session,
            PharmacistReview,
            {"prescription_id": historical_prescription.id, "pharmacist_id": pharmacist.id},
            {
                "hospital_id": hospital.id,
                "status": PharmacistReviewStatus.MODIFICATION_REQUESTED,
                "decision": PharmacistDecision.REQUEST_MODIFICATION,
                "notes": "Seeded historical pharmacist escalation for dangerous doctor override.",
                "acknowledgement_reason": "",
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        historical_override_record, historical_override_record_created = await get_or_create(
            session,
            Override,
            {"alert_id": historical_alert.id, "doctor_id": doctor.id},
            {
                "decision": OverrideDecision.CONTINUE_WITH_OVERRIDE,
                "reason_code": "seeded_historical_override",
                "reason_text": "Synthetic historical dangerous override retained for Stage 3 near-miss evidence.",
            },
        )

        intervention, intervention_created = await get_or_create(
            session,
            PharmacistIntervention,
            {
                "pharmacist_review_id": historical_review.id,
                "reason_code": "renal_bleeding_risk",
                "description": "Pharmacist blocked unsafe ibuprofen order in CKD plus warfarin scenario.",
            },
            {
                "prescription_id": historical_prescription.id,
                "alert_id": historical_alert.id,
                "intervention_type": InterventionType.DRUG_INTERACTION,
                "severity": AlertSeverity.HIGH,
                "recommended_change": "Switch to paracetamol or obtain safer alternative confirmation.",
                "doctor_contacted": True,
                "accepted_by_doctor": None,
            },
        )

        near_miss, near_miss_created = await get_or_create(
            session,
            NearMiss,
            {
                "pharmacist_review_id": historical_review.id,
                "event_type": "renal_and_bleeding_risk",
                "description": "Potential harm prevented before dispensing during pharmacist escalation.",
            },
            {
                "hospital_id": hospital.id,
                "patient_id": meera.id,
                "prescription_id": historical_prescription.id,
                "alert_id": historical_alert.id,
                "severity": AlertSeverity.HIGH,
                "detection_source": NearMissDetectionSource.PHARMACIST_REVIEW,
                "potential_harm": "Acute kidney injury or major bleeding event.",
                "prevented_action": "Held before dispensing and returned for doctor modification.",
                "contributing_factors": ["reduced_egfr", "warfarin_use", "dangerous_override"],
                "outcome_status": NearMissOutcomeStatus.HARM_PREVENTED,
                "learning_status": "RECORDED",
            },
        )

        historical_evidence, historical_evidence_created = await get_or_create(
            session,
            LocalLearningEvidence,
            {
                "source_type": LearningEvidenceSourceType.NEAR_MISS,
                "source_id": near_miss.id,
                "prescription_id": historical_prescription.id,
            },
            {
                "hospital_id": hospital.id,
                "alert_type": "renal_and_bleeding_risk",
                "medication_context": {
                    "medications": ["Ibuprofen"],
                    "patient_risk_context": ["reduced_egfr", "warfarin_use", "advanced_age"],
                    "prototype": True,
                },
                "risk_features": ["reduced_egfr", "warfarin_use", "advanced_age"],
                "clinician_action": "override",
                "pharmacist_action": "hold_and_request_modification",
                "outcome_label": LearningEvidenceLabel.PREVENTED_HARMFUL_PATTERN,
                "near_miss_label": True,
                "learning_weight": 1.0,
                "evidence_version": "local-evidence-v1",
            },
        )

        _, historical_lineage_created = await get_or_create(
            session,
            Stage8EvidenceLineage,
            {"evidence_id": historical_evidence.id},
            {
                "near_miss_id": near_miss.id,
                "hospital_id": hospital.id,
                "state": "RECORDED_LOCAL",
                "dataset_manifest_hash": "",
                "federation_experiment_id": None,
                "client_result_id": None,
                "model_version_id": None,
                "model_weights_hash": "",
                "audit_correlation_id": "case_stage3_meera_historical_near_miss",
                "privacy_label": "hospital-local prototype evidence; patient identifiers excluded from federation artifacts",
            },
        )

        routine_queue_event, routine_queue_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_stage3_routine_review", "event_type": AgentEventType.PHARMACY_REVIEW_CREATED},
            {
                "correlation_id": "case_stage3_routine_review",
                "prescription_id": routine_prescription.id,
                "parent_event_id": None,
                "hospital_id": hospital.id,
                "agent_name": "pharmacy_router",
                "execution_status": AgentExecutionStatus.PENDING,
                "input_summary": {"review_id": routine_review.id, "prototype": True},
                "observation": "Routine low-risk prescription entered the seeded pharmacy queue.",
                "decision": "QUEUE_FOR_PHARMACY",
                "action": "Create seeded ready-to-dispense review.",
                "explanation": "Synthetic Stage 3 routine queue seed.",
                "confidence": 1.0,
                "evidence_references": [],
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        override_hold_event, override_hold_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_stage3_meera_override", "event_type": AgentEventType.PHARMACY_REVIEW_CREATED},
            {
                "correlation_id": "case_stage3_meera_override",
                "prescription_id": override_prescription.id,
                "parent_event_id": None,
                "hospital_id": hospital.id,
                "agent_name": "pharmacy_router",
                "execution_status": AgentExecutionStatus.PENDING,
                "input_summary": {"review_id": override_review.id, "prototype": True},
                "observation": "High-risk dangerous override required pharmacist escalation.",
                "decision": "QUEUE_FOR_PHARMACY",
                "action": "Create seeded dangerous-override pharmacy review.",
                "explanation": "Synthetic Stage 3 dangerous-override queue seed for pharmacist demonstration.",
                "confidence": 0.98,
                "evidence_references": override_alert.evidence_source,
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        learning_event, learning_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_stage3_meera_historical_near_miss", "event_type": AgentEventType.LOCAL_LEARNING_EVIDENCE_CREATED},
            {
                "correlation_id": "case_stage3_meera_historical_near_miss",
                "prescription_id": historical_prescription.id,
                "parent_event_id": None,
                "hospital_id": hospital.id,
                "agent_name": "learning_agent",
                "execution_status": AgentExecutionStatus.COMPLETED,
                "input_summary": {"evidence_id": historical_evidence.id, "prototype": True},
                "observation": "Near-miss intervention converted into structured local learning evidence.",
                "decision": "STORE_LOCAL_EVIDENCE",
                "action": "Persist Stage 3 local evidence for future federated rounds.",
                "explanation": "Synthetic Stage 3 learning evidence seed only. No federated update occurred.",
                "confidence": 0.94,
                "evidence_references": [{"label": "local-evidence-v1", "type": "prototype"}],
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        historical_hold_event, historical_hold_event_created = await get_or_create(
            session,
            AgentEvent,
            {"run_id": "run_stage3_meera_historical_near_miss", "event_type": AgentEventType.PHARMACY_REVIEW_HELD},
            {
                "correlation_id": "case_stage3_meera_historical_near_miss",
                "prescription_id": historical_prescription.id,
                "parent_event_id": None,
                "hospital_id": hospital.id,
                "agent_name": pharmacist.name,
                "execution_status": AgentExecutionStatus.COMPLETED,
                "input_summary": {"review_id": historical_review.id, "prototype": True},
                "observation": "High-risk dangerous override required pharmacist escalation.",
                "decision": "HOLD_AND_ESCALATE",
                "action": "Hold order and request doctor modification.",
                "explanation": "Synthetic Stage 3 historical near-miss seed for pharmacist demonstration.",
                "confidence": 0.98,
                "evidence_references": historical_alert.evidence_source,
                "started_at": datetime.now(UTC),
                "completed_at": datetime.now(UTC),
            },
        )

        general_dispense_evidence, general_dispense_evidence_created = await get_or_create(
            session,
            LocalLearningEvidence,
            {"hospital_id": hospital.id, "source_type": LearningEvidenceSourceType.DISPENSE, "source_id": routine_review.id},
            {
                "prescription_id": routine_prescription.id,
                "alert_type": "routine_dispense_outcome",
                "medication_context": {"severity": "LOW", "medication": "Paracetamol"},
                "risk_features": ["routine_case", "dispense_outcome"],
                "clinician_action": "finalised",
                "pharmacist_action": "dispense_completed",
                "outcome_label": LearningEvidenceLabel.LOW_VALUE_ALERT,
                "near_miss_label": False,
                "learning_weight": 0.35,
                "evidence_version": "local-evidence-v1",
            },
        )
        stage4_local_evidence_created += int(general_dispense_evidence_created)

        hospital_b, hospital_b_created = await get_or_create(
            session,
            Hospital,
            {"code": "MEDX-REN-002"},
            {
                "name": "MedX Renal and Geriatric Prototype",
                "region": "Bengaluru",
                "formulary_profile": {
                    "prototype_label": "Synthetic renal and geriatric hospital",
                    "preferred_analgesic_for_ckd": "Paracetamol",
                    "federated_evidence_status": "Stage 4 real Flower participant",
                },
            },
        )
        stage4_hospitals_created += int(hospital_b_created)

        hospital_c, hospital_c_created = await get_or_create(
            session,
            Hospital,
            {"code": "MEDX-ALG-003"},
            {
                "name": "MedX Allergy and Incomplete Record Prototype",
                "region": "Hyderabad",
                "formulary_profile": {
                    "prototype_label": "Synthetic allergy and abstention hospital",
                    "preferred_antibiotic_substitute": "Azithromycin",
                    "federated_evidence_status": "Stage 4 real Flower participant",
                },
            },
        )
        stage4_hospitals_created += int(hospital_c_created)

        additional_users = [
            (hospital_b, "ren.admin@medx-demo.local", "Raghav Iyer", UserRole.FEDERATION_ADMIN),
            (hospital_b, "meena.sen@medx-demo.local", "Dr. Meena Sen", UserRole.DOCTOR),
            (hospital_b, "neha.kulkarni@medx-demo.local", "Neha Kulkarni", UserRole.PHARMACIST),
            (hospital_c, "alg.admin@medx-demo.local", "Sanya Das", UserRole.FEDERATION_ADMIN),
            (hospital_c, "rahul.verma@medx-demo.local", "Dr. Rahul Verma", UserRole.DOCTOR),
            (hospital_c, "kavya.pillai@medx-demo.local", "Kavya Pillai", UserRole.PHARMACIST),
        ]
        users_by_email: dict[str, User] = {federation_admin.email: federation_admin}
        for user_hospital, email, name, role in additional_users:
            seeded_user, seeded_user_created = await get_or_create(
                session,
                User,
                {"email": email},
                {"hospital_id": user_hospital.id, "name": name, "role": role},
            )
            users_by_email[email] = seeded_user
            stage4_users_created += int(seeded_user_created)

        stage4_patient_specs = [
            (
                hospital,
                doctor,
                "MRN-MEDX-1003",
                "Lakshmi Nair",
                59,
                "F",
                ["Osteoarthritis"],
                [],
                [{"name": "Paracetamol", "dose": "500 mg", "frequency": "As needed", "simulated": True}],
                medication_records["Paracetamol"],
                LearningEvidenceSourceType.DISPENSE,
                "paracetamol_safe_dispense",
                LearningEvidenceLabel.LOW_VALUE_ALERT,
                False,
                "dispense_completed",
                ["routine_case", "analgesic_safe"],
                "LOW",
            ),
            (
                hospital_b,
                users_by_email["meena.sen@medx-demo.local"],
                "MRN-REN-2001",
                "Savitri Rao",
                77,
                "F",
                ["Chronic kidney disease", "Atrial fibrillation"],
                [],
                [{"name": "Warfarin", "dose": "5 mg", "frequency": "Once daily", "simulated": True}],
                medication_records["Ibuprofen"],
                LearningEvidenceSourceType.NEAR_MISS,
                "renal_nsaid_near_miss",
                LearningEvidenceLabel.PREVENTED_HARMFUL_PATTERN,
                True,
                "hold_and_request_modification",
                ["ckd", "nsaid", "anticoagulant", "bleeding-risk"],
                "CRITICAL",
            ),
            (
                hospital_b,
                users_by_email["meena.sen@medx-demo.local"],
                "MRN-REN-2002",
                "Gopal Menon",
                81,
                "M",
                ["Chronic kidney disease", "Hypertension"],
                [],
                [{"name": "Warfarin", "dose": "3 mg", "frequency": "Once daily", "simulated": True}],
                medication_records["Paracetamol"],
                LearningEvidenceSourceType.INTERVENTION,
                "renal_safe_substitution",
                LearningEvidenceLabel.SAFE_OVERRIDE,
                False,
                "recommended_substitution",
                ["ckd", "elderly", "safe_alternative"],
                "MEDIUM",
            ),
            (
                hospital_b,
                users_by_email["meena.sen@medx-demo.local"],
                "MRN-REN-2003",
                "Farida Khan",
                73,
                "F",
                ["Chronic kidney disease"],
                [],
                [{"name": "Warfarin", "dose": "2 mg", "frequency": "Once daily", "simulated": True}],
                medication_records["Ibuprofen"],
                LearningEvidenceSourceType.INTERVENTION,
                "renal_high_risk_intervention",
                LearningEvidenceLabel.CONFIRMED_HARMFUL_PATTERN,
                False,
                "pharmacist_hold",
                ["ckd", "nsaid", "renal-risk"],
                "HIGH",
            ),
            (
                hospital_c,
                users_by_email["rahul.verma@medx-demo.local"],
                "MRN-ALG-3001",
                "Aravind Joseph",
                29,
                "M",
                ["Sinusitis"],
                [{"substance": "Amoxicillin", "reaction": "Rash", "simulated": True}],
                [],
                medication_records["Amoxicillin"],
                LearningEvidenceSourceType.INTERVENTION,
                "amoxicillin_allergy_block",
                LearningEvidenceLabel.CONFIRMED_HARMFUL_PATTERN,
                False,
                "block_due_to_allergy",
                ["allergy", "beta-lactam"],
                "HIGH",
            ),
            (
                hospital_c,
                users_by_email["rahul.verma@medx-demo.local"],
                "MRN-ALG-3002",
                "Pooja Sharma",
                42,
                "F",
                ["Urinary tract symptoms"],
                [],
                [],
                medication_records["Amoxicillin"],
                LearningEvidenceSourceType.PHARMACIST_REVIEW,
                "missing_record_abstention",
                LearningEvidenceLabel.INSUFFICIENT_EVIDENCE,
                False,
                "request_missing_evidence",
                ["missing_information", "incomplete_record"],
                "HIGH",
            ),
            (
                hospital_c,
                users_by_email["rahul.verma@medx-demo.local"],
                "MRN-ALG-3003",
                "Devika Paul",
                36,
                "F",
                ["Dental pain"],
                [{"substance": "Amoxicillin", "reaction": "Swelling", "simulated": True}],
                [],
                medication_records["Paracetamol"],
                LearningEvidenceSourceType.DISPENSE,
                "allergy_safe_dispense",
                LearningEvidenceLabel.LOW_VALUE_ALERT,
                False,
                "dispense_completed",
                ["allergy_documented", "safe_alternative"],
                "LOW",
            ),
        ]

        for hospital_ref, doctor_ref, mrn, patient_name, age, sex, diagnoses, allergies, active_meds, medication_ref, source_type, alert_type, outcome_label, near_miss_label, pharmacist_action, risk_features, severity in stage4_patient_specs:
            patient, patient_created = await get_or_create(
                session,
                Patient,
                {"hospital_id": hospital_ref.id, "medical_record_number": mrn},
                {
                    "name": patient_name,
                    "age": age,
                    "sex": sex,
                    "diagnoses": diagnoses,
                    "allergies": allergies,
                    "relevant_labs": [{"name": "eGFR", "value": "31", "simulated": True}] if "kidney" in " ".join(diagnoses).lower() else [],
                    "active_medications": active_meds,
                },
            )
            stage4_patients_created += int(patient_created)
            prescription, seeded_prescription_created = await get_or_create(
                session,
                Prescription,
                {"patient_id": patient.id, "doctor_id": doctor_ref.id, "clinical_notes": f"Stage 4 federation seed: {alert_type}"},
                {
                    "hospital_id": hospital_ref.id,
                    "status": PrescriptionStatus.DISPENSED if "dispense" in pharmacist_action else PrescriptionStatus.PHARMACY_HELD,
                },
            )
            stage4_prescriptions_created += int(seeded_prescription_created)
            item, seeded_item_created = await get_or_create(
                session,
                PrescriptionItem,
                {"prescription_id": prescription.id, "medication_id": medication_ref.id},
                {
                    "dose": "500" if medication_ref.generic_name == "Paracetamol" else "400",
                    "unit": "mg",
                    "frequency": "Twice daily",
                    "duration": "5 days",
                    "route": "Oral",
                    "instructions": f"Stage 4 federation seed for {alert_type}.",
                },
            )
            stage4_items_created += int(seeded_item_created)
            evidence, evidence_created = await get_or_create(
                session,
                LocalLearningEvidence,
                {"hospital_id": hospital_ref.id, "source_type": source_type, "source_id": prescription.id},
                {
                    "prescription_id": prescription.id,
                    "alert_type": alert_type,
                    "medication_context": {
                        "severity": severity,
                        "medication": medication_ref.generic_name,
                        "prototype": True,
                    },
                    "risk_features": risk_features,
                    "clinician_action": "doctor_reviewed",
                    "pharmacist_action": pharmacist_action,
                    "outcome_label": outcome_label,
                    "near_miss_label": near_miss_label,
                    "learning_weight": 1.0 if near_miss_label else 0.8 if outcome_label == LearningEvidenceLabel.CONFIRMED_HARMFUL_PATTERN else 0.45,
                    "evidence_version": "local-evidence-v1",
                },
            )
            stage4_local_evidence_created += int(evidence_created)

        asha_patient, asha_patient_created = await get_or_create(
            session,
            Patient,
            {"hospital_id": hospital_c.id, "medical_record_number": "MRN-ALG-3004"},
            {
                "name": "Asha Iyer",
                "age": 72,
                "sex": "F",
                "diagnoses": ["Chronic kidney disease", "Atrial fibrillation"],
                "allergies": [{"substance": "None relevant", "reaction": "No known allergy in scenario", "simulated": True}],
                "relevant_labs": [{"name": "eGFR", "value": "31", "recent": True, "simulated": True}],
                "active_medications": [{"name": "Warfarin", "dose": "4 mg", "frequency": "Once daily", "simulated": True}],
            },
        )
        asha_prescription, asha_prescription_created = await get_or_create(
            session,
            Prescription,
            {
                "patient_id": asha_patient.id,
                "doctor_id": users_by_email["rahul.verma@medx-demo.local"].id,
                "clinical_notes": "Stage 8 similar-pattern receiver prescription",
            },
            {
                "hospital_id": hospital_c.id,
                "status": PrescriptionStatus.DRAFT,
            },
        )
        asha_item, asha_item_created = await get_or_create(
            session,
            PrescriptionItem,
            {"prescription_id": asha_prescription.id, "medication_id": medication_records["Ibuprofen"].id},
            {
                "dose": "400",
                "unit": "mg",
                "frequency": "Every 8 hours",
                "duration": "5 days",
                "route": "Oral",
                "instructions": "Stage 8 prototype similar-pattern order.",
            },
        )

        await session.commit()

        return {
            "hospitals_created": int(hospital_created),
            "users_created": int(doctor_created) + int(pharmacist_created) + stage4_users_created,
            "patients_created": int(meera_created) + int(arjun_created) + stage4_patients_created + int(asha_patient_created),
            "medications_created": medication_creations,
            "prescriptions_created": int(prescription_created)
            + int(routine_prescription_created)
            + int(override_prescription_created)
            + int(historical_prescription_created)
            + stage4_prescriptions_created
            + int(asha_prescription_created),
            "prescription_items_created": int(item_created)
            + int(routine_item_created)
            + int(override_item_created)
            + int(historical_item_created)
            + stage4_items_created
            + int(asha_item_created),
            "alerts_created": int(renal_alert_created) + int(missing_alert_created) + int(override_alert_created) + int(historical_alert_created),
            "agent_events_created": int(root_event_created)
            + int(safety_event_created)
            + int(gap_event_created)
            + int(routine_queue_event_created)
            + int(override_hold_event_created)
            + int(learning_event_created)
            + int(historical_hold_event_created),
            "pharmacist_reviews_created": int(routine_review_created) + int(override_review_created) + int(historical_review_created),
            "overrides_created": int(override_record_created) + int(historical_override_record_created),
            "pharmacist_interventions_created": int(intervention_created),
            "near_misses_created": int(near_miss_created),
            "local_learning_evidence_created": int(historical_evidence_created) + stage4_local_evidence_created,
            "stage8_lineage_created": int(historical_lineage_created),
            "stage4_additional_hospitals_created": stage4_hospitals_created,
        }


if __name__ == "__main__":
    print(json.dumps(asyncio.run(seed()), indent=2))
