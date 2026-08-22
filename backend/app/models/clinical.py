from __future__ import annotations

from datetime import datetime
from enum import Enum

from sqlalchemy import JSON, Boolean, DateTime, Enum as SqlEnum, Float, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db import Base


def enum_column(enum_type: type[Enum], *, length: int) -> SqlEnum:
    return SqlEnum(enum_type, native_enum=False, validate_strings=True, create_constraint=True, length=length)


class UserRole(str, Enum):
    DOCTOR = "DOCTOR"
    PHARMACIST = "PHARMACIST"
    HOSPITAL_ADMIN = "HOSPITAL_ADMIN"
    FEDERATION_ADMIN = "FEDERATION_ADMIN"


class PrescriptionStatus(str, Enum):
    DRAFT = "DRAFT"
    UNDER_REVIEW = "UNDER_REVIEW"
    ALERTED = "ALERTED"
    APPROVED = "APPROVED"
    OVERRIDDEN = "OVERRIDDEN"
    FINALISED = "FINALISED"
    PHARMACY_REVIEW = "PHARMACY_REVIEW"
    PHARMACY_HELD = "PHARMACY_HELD"
    MODIFICATION_REQUESTED = "MODIFICATION_REQUESTED"
    READY_TO_DISPENSE = "READY_TO_DISPENSE"
    DISPENSED = "DISPENSED"
    CANCELLED = "CANCELLED"


class AlertSeverity(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class AlertStatus(str, Enum):
    OPEN = "OPEN"
    ACCEPTED = "ACCEPTED"
    OVERRIDDEN = "OVERRIDDEN"
    DISMISSED = "DISMISSED"
    RESOLVED = "RESOLVED"


class OverrideDecision(str, Enum):
    CONTINUE_WITH_OVERRIDE = "CONTINUE_WITH_OVERRIDE"
    MODIFY_PRESCRIPTION = "MODIFY_PRESCRIPTION"
    CANCEL_PRESCRIPTION = "CANCEL_PRESCRIPTION"


class AgentEventType(str, Enum):
    PRESCRIPTION_SUBMITTED = "PRESCRIPTION_SUBMITTED"
    ORCHESTRATION_STARTED = "ORCHESTRATION_STARTED"
    INITIAL_SAFETY_ASSESSMENT_COMPLETED = "INITIAL_SAFETY_ASSESSMENT_COMPLETED"
    CONTEXT_ASSESSMENT_STARTED = "CONTEXT_ASSESSMENT_STARTED"
    CONTEXT_ASSESSMENT_COMPLETED = "CONTEXT_ASSESSMENT_COMPLETED"
    SAFETY_ASSESSMENT_STARTED = "SAFETY_ASSESSMENT_STARTED"
    SAFETY_ASSESSMENT_COMPLETED = "SAFETY_ASSESSMENT_COMPLETED"
    LEARNING_SIGNAL_RETRIEVED = "LEARNING_SIGNAL_RETRIEVED"
    FEDERATED_EVIDENCE_RETRIEVED = "FEDERATED_EVIDENCE_RETRIEVED"
    FINAL_SAFETY_ASSESSMENT_COMPLETED = "FINAL_SAFETY_ASSESSMENT_COMPLETED"
    EXPLAINABILITY_GENERATED = "EXPLAINABILITY_GENERATED"
    ALERT_DELIVERED = "ALERT_DELIVERED"
    ORCHESTRATION_COMPLETED = "ORCHESTRATION_COMPLETED"
    PHARMACY_REVIEW_CREATED = "PHARMACY_REVIEW_CREATED"
    PHARMACY_REVIEW_STARTED = "PHARMACY_REVIEW_STARTED"
    PHARMACY_REVIEW_APPROVED = "PHARMACY_REVIEW_APPROVED"
    PHARMACY_REVIEW_HELD = "PHARMACY_REVIEW_HELD"
    MODIFICATION_REQUESTED = "MODIFICATION_REQUESTED"
    PHARMACIST_INTERVENTION_RECORDED = "PHARMACIST_INTERVENTION_RECORDED"
    NEAR_MISS_RECORDED = "NEAR_MISS_RECORDED"
    PRESCRIPTION_READY_TO_DISPENSE = "PRESCRIPTION_READY_TO_DISPENSE"
    PRESCRIPTION_DISPENSED = "PRESCRIPTION_DISPENSED"
    LOCAL_LEARNING_EVIDENCE_CREATED = "LOCAL_LEARNING_EVIDENCE_CREATED"
    PHARMACY_REVIEW_FAILED = "PHARMACY_REVIEW_FAILED"
    REQUEST_INFORMATION = "REQUEST_INFORMATION"
    ABSTAIN_AND_REFER = "ABSTAIN_AND_REFER"


class AgentExecutionStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    ABSTAINED = "ABSTAINED"
    SKIPPED = "SKIPPED"
    TIMED_OUT = "TIMED_OUT"


class PharmacistReviewStatus(str, Enum):
    CREATED = "CREATED"
    ACTIVE = "ACTIVE"
    APPROVED = "APPROVED"
    HELD = "HELD"
    MODIFICATION_REQUESTED = "MODIFICATION_REQUESTED"
    READY_TO_DISPENSE = "READY_TO_DISPENSE"
    DISPENSED = "DISPENSED"
    FAILED = "FAILED"


class PharmacistDecision(str, Enum):
    APPROVE = "APPROVE"
    HOLD = "HOLD"
    REQUEST_MODIFICATION = "REQUEST_MODIFICATION"
    REJECT = "REJECT"
    DISPENSE = "DISPENSE"
    READY_TO_DISPENSE = "READY_TO_DISPENSE"


class InterventionType(str, Enum):
    DOSE_CORRECTION = "DOSE_CORRECTION"
    DRUG_INTERACTION = "DRUG_INTERACTION"
    ALLERGY_RISK = "ALLERGY_RISK"
    DUPLICATE_THERAPY = "DUPLICATE_THERAPY"
    CONTRAINDICATION = "CONTRAINDICATION"
    RENAL_ADJUSTMENT = "RENAL_ADJUSTMENT"
    HEPATIC_ADJUSTMENT = "HEPATIC_ADJUSTMENT"
    FORMULARY_SUBSTITUTION = "FORMULARY_SUBSTITUTION"
    MISSING_INFORMATION = "MISSING_INFORMATION"
    OTHER = "OTHER"


class NearMissDetectionSource(str, Enum):
    DOCTOR_ALERT = "DOCTOR_ALERT"
    PHARMACIST_REVIEW = "PHARMACIST_REVIEW"
    AGENT_SYSTEM = "AGENT_SYSTEM"
    MANUAL_REPORT = "MANUAL_REPORT"


class NearMissOutcomeStatus(str, Enum):
    HARM_PREVENTED = "HARM_PREVENTED"
    NO_HARM = "NO_HARM"
    PENDING_FOLLOWUP = "PENDING_FOLLOWUP"
    UNKNOWN = "UNKNOWN"


class LearningEvidenceSourceType(str, Enum):
    PHARMACIST_REVIEW = "PHARMACIST_REVIEW"
    INTERVENTION = "INTERVENTION"
    NEAR_MISS = "NEAR_MISS"
    DISPENSE = "DISPENSE"


class LearningEvidenceLabel(str, Enum):
    CONFIRMED_HARMFUL_PATTERN = "CONFIRMED_HARMFUL_PATTERN"
    PREVENTED_HARMFUL_PATTERN = "PREVENTED_HARMFUL_PATTERN"
    SAFE_OVERRIDE = "SAFE_OVERRIDE"
    LOW_VALUE_ALERT = "LOW_VALUE_ALERT"
    UNRESOLVED_EVENT = "UNRESOLVED_EVENT"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"


class Hospital(Base):
    __tablename__ = "hospitals"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True, index=True)
    region: Mapped[str] = mapped_column(String(120), nullable=False)
    formulary_profile: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    users = relationship("User", back_populates="hospital")
    patients = relationship("Patient", back_populates="hospital")
    prescriptions = relationship("Prescription", back_populates="hospital")
    agent_events = relationship("AgentEvent", back_populates="hospital")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    email: Mapped[str] = mapped_column(String(180), nullable=False, unique=True, index=True)
    role: Mapped[UserRole] = mapped_column(enum_column(UserRole, length=32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    hospital = relationship("Hospital", back_populates="users")
    prescriptions = relationship("Prescription", back_populates="doctor")
    overrides = relationship("Override", back_populates="doctor")
    pharmacist_reviews = relationship("PharmacistReview", back_populates="pharmacist")


class Patient(Base):
    __tablename__ = "patients"
    __table_args__ = (UniqueConstraint("hospital_id", "medical_record_number", name="uq_patients_hospital_mrn"),)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    medical_record_number: Mapped[str] = mapped_column(String(80), nullable=False)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    age: Mapped[int] = mapped_column(nullable=False)
    sex: Mapped[str] = mapped_column(String(20), nullable=False)
    diagnoses: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    allergies: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    relevant_labs: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    active_medications: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    hospital = relationship("Hospital", back_populates="patients")
    prescriptions = relationship("Prescription", back_populates="patient")


class Medication(Base):
    __tablename__ = "medications"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    generic_name: Mapped[str] = mapped_column(String(180), nullable=False, unique=True, index=True)
    brand_name: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    dosage_form: Mapped[str] = mapped_column(String(80), nullable=False)
    strength: Mapped[str] = mapped_column(String(80), nullable=False)
    interaction_tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    contraindication_tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    prescription_items = relationship("PrescriptionItem", back_populates="medication")


class Prescription(Base):
    __tablename__ = "prescriptions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), nullable=False, index=True)
    doctor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    status: Mapped[PrescriptionStatus] = mapped_column(
        enum_column(PrescriptionStatus, length=32), nullable=False, default=PrescriptionStatus.DRAFT
    )
    clinical_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    last_review_signature: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    last_review_run_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    finalised_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    patient = relationship("Patient", back_populates="prescriptions")
    doctor = relationship("User", back_populates="prescriptions")
    hospital = relationship("Hospital", back_populates="prescriptions")
    items = relationship("PrescriptionItem", back_populates="prescription", cascade="all, delete-orphan")
    alerts = relationship("ClinicalAlert", back_populates="prescription", cascade="all, delete-orphan")
    pharmacist_reviews = relationship("PharmacistReview", back_populates="prescription", cascade="all, delete-orphan")
    learning_evidence = relationship("LocalLearningEvidence", back_populates="prescription", cascade="all, delete-orphan")


class PrescriptionItem(Base):
    __tablename__ = "prescription_items"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"), nullable=False, index=True)
    medication_id: Mapped[int] = mapped_column(ForeignKey("medications.id"), nullable=False, index=True)
    dose: Mapped[str] = mapped_column(String(80), nullable=False)
    unit: Mapped[str] = mapped_column(String(40), nullable=False, default="mg")
    frequency: Mapped[str] = mapped_column(String(80), nullable=False)
    duration: Mapped[str] = mapped_column(String(80), nullable=False)
    route: Mapped[str] = mapped_column(String(80), nullable=False)
    instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")

    prescription = relationship("Prescription", back_populates="items")
    medication = relationship("Medication", back_populates="prescription_items")
    alerts = relationship("ClinicalAlert", back_populates="prescription_item")


class ClinicalAlert(Base):
    __tablename__ = "clinical_alerts"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"), nullable=False, index=True)
    prescription_item_id: Mapped[int | None] = mapped_column(ForeignKey("prescription_items.id"), nullable=True, index=True)
    alert_type: Mapped[str] = mapped_column(String(120), nullable=False)
    severity: Mapped[AlertSeverity] = mapped_column(enum_column(AlertSeverity, length=20), nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    technical_reason: Mapped[str] = mapped_column(Text, nullable=False)
    clinician_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    recommendation: Mapped[str] = mapped_column(String(120), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    decision: Mapped[str | None] = mapped_column(String(120), nullable=True)
    review_run_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    is_blocking: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    evidence_source: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[AlertStatus] = mapped_column(
        enum_column(AlertStatus, length=20), nullable=False, default=AlertStatus.OPEN
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    prescription = relationship("Prescription", back_populates="alerts")
    prescription_item = relationship("PrescriptionItem", back_populates="alerts")
    overrides = relationship("Override", back_populates="alert", cascade="all, delete-orphan")


class Override(Base):
    __tablename__ = "overrides"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    alert_id: Mapped[int] = mapped_column(ForeignKey("clinical_alerts.id"), nullable=False, index=True)
    doctor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    decision: Mapped[OverrideDecision] = mapped_column(enum_column(OverrideDecision, length=40), nullable=False)
    reason_code: Mapped[str] = mapped_column(String(80), nullable=False)
    reason_text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    alert = relationship("ClinicalAlert", back_populates="overrides")
    doctor = relationship("User", back_populates="overrides")


class AgentEvent(Base):
    __tablename__ = "agent_events"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    run_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    correlation_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    parent_event_id: Mapped[int | None] = mapped_column(ForeignKey("agent_events.id"), nullable=True, index=True)
    prescription_id: Mapped[int | None] = mapped_column(ForeignKey("prescriptions.id"), nullable=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    agent_name: Mapped[str] = mapped_column(String(80), nullable=False)
    event_type: Mapped[AgentEventType] = mapped_column(enum_column(AgentEventType, length=48), nullable=False)
    execution_status: Mapped[AgentExecutionStatus] = mapped_column(
        enum_column(AgentExecutionStatus, length=20), nullable=False
    )
    review_signature: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    input_summary: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    observation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    decision: Mapped[str] = mapped_column(Text, nullable=False, default="")
    action: Mapped[str] = mapped_column(Text, nullable=False, default="")
    explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    evidence_references: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    hospital = relationship("Hospital", back_populates="agent_events")
    parent_event = relationship("AgentEvent", remote_side="AgentEvent.id")


class PharmacistReview(Base):
    __tablename__ = "pharmacist_reviews"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"), nullable=False, index=True)
    pharmacist_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    status: Mapped[PharmacistReviewStatus] = mapped_column(
        enum_column(PharmacistReviewStatus, length=32), nullable=False, default=PharmacistReviewStatus.CREATED
    )
    decision: Mapped[PharmacistDecision | None] = mapped_column(enum_column(PharmacistDecision, length=32), nullable=True)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    acknowledgement_reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    prescription = relationship("Prescription", back_populates="pharmacist_reviews")
    pharmacist = relationship("User", back_populates="pharmacist_reviews")
    interventions = relationship("PharmacistIntervention", back_populates="pharmacist_review", cascade="all, delete-orphan")
    near_misses = relationship("NearMiss", back_populates="pharmacist_review", cascade="all, delete-orphan")


class PharmacistIntervention(Base):
    __tablename__ = "pharmacist_interventions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    pharmacist_review_id: Mapped[int] = mapped_column(ForeignKey("pharmacist_reviews.id"), nullable=False, index=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"), nullable=False, index=True)
    alert_id: Mapped[int | None] = mapped_column(ForeignKey("clinical_alerts.id"), nullable=True, index=True)
    intervention_type: Mapped[InterventionType] = mapped_column(enum_column(InterventionType, length=40), nullable=False)
    severity: Mapped[AlertSeverity] = mapped_column(enum_column(AlertSeverity, length=20), nullable=False)
    reason_code: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_change: Mapped[str] = mapped_column(Text, nullable=False, default="")
    doctor_contacted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    accepted_by_doctor: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    pharmacist_review = relationship("PharmacistReview", back_populates="interventions")


class NearMiss(Base):
    __tablename__ = "near_misses"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"), nullable=False, index=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"), nullable=False, index=True)
    pharmacist_review_id: Mapped[int] = mapped_column(ForeignKey("pharmacist_reviews.id"), nullable=False, index=True)
    alert_id: Mapped[int | None] = mapped_column(ForeignKey("clinical_alerts.id"), nullable=True, index=True)
    event_type: Mapped[str] = mapped_column(String(120), nullable=False)
    severity: Mapped[AlertSeverity] = mapped_column(enum_column(AlertSeverity, length=20), nullable=False)
    detection_source: Mapped[NearMissDetectionSource] = mapped_column(
        enum_column(NearMissDetectionSource, length=32), nullable=False
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    potential_harm: Mapped[str] = mapped_column(Text, nullable=False)
    prevented_action: Mapped[str] = mapped_column(Text, nullable=False)
    contributing_factors: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    outcome_status: Mapped[NearMissOutcomeStatus] = mapped_column(
        enum_column(NearMissOutcomeStatus, length=32), nullable=False
    )
    learning_status: Mapped[str] = mapped_column(String(40), nullable=False, default="PENDING")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    pharmacist_review = relationship("PharmacistReview", back_populates="near_misses")


class LocalLearningEvidence(Base):
    __tablename__ = "local_learning_evidence"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    source_type: Mapped[LearningEvidenceSourceType] = mapped_column(
        enum_column(LearningEvidenceSourceType, length=32), nullable=False
    )
    source_id: Mapped[int] = mapped_column(nullable=False, index=True)
    prescription_id: Mapped[int] = mapped_column(ForeignKey("prescriptions.id"), nullable=False, index=True)
    alert_type: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    medication_context: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    risk_features: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    clinician_action: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    pharmacist_action: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    outcome_label: Mapped[LearningEvidenceLabel] = mapped_column(
        enum_column(LearningEvidenceLabel, length=40), nullable=False
    )
    near_miss_label: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    learning_weight: Mapped[float] = mapped_column(Float, nullable=False, default=0.5)
    evidence_version: Mapped[str] = mapped_column(String(40), nullable=False, default="local-evidence-v1")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    prescription = relationship("Prescription", back_populates="learning_evidence")


class Stage8EvidenceLineage(Base):
    __tablename__ = "stage8_evidence_lineage"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    evidence_id: Mapped[int] = mapped_column(ForeignKey("local_learning_evidence.id"), nullable=False, unique=True, index=True)
    near_miss_id: Mapped[int | None] = mapped_column(ForeignKey("near_misses.id"), nullable=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(40), nullable=False, default="RECORDED_LOCAL")
    dataset_manifest_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    federation_experiment_id: Mapped[int | None] = mapped_column(ForeignKey("federation_experiments.id"), nullable=True, index=True)
    client_result_id: Mapped[int | None] = mapped_column(ForeignKey("federation_client_results.id"), nullable=True, index=True)
    model_version_id: Mapped[int | None] = mapped_column(ForeignKey("federation_model_versions.id"), nullable=True, index=True)
    model_weights_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    audit_correlation_id: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    privacy_label: Mapped[str] = mapped_column(String(180), nullable=False, default="Hospital-local prototype evidence")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    evidence = relationship("LocalLearningEvidence")
    near_miss = relationship("NearMiss")
    hospital = relationship("Hospital")
