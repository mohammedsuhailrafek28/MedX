from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AgentEventType
from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import InterventionType
from backend.app.models.clinical import LearningEvidenceLabel
from backend.app.models.clinical import LearningEvidenceSourceType
from backend.app.models.clinical import NearMissDetectionSource
from backend.app.models.clinical import NearMissOutcomeStatus
from backend.app.models.clinical import OverrideDecision
from backend.app.models.clinical import PharmacistDecision
from backend.app.models.clinical import PharmacistReviewStatus
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import UserRole


class HospitalBase(BaseModel):
    name: str
    code: str
    region: str
    formulary_profile: dict[str, object] = Field(default_factory=dict)


class HospitalCreate(HospitalBase):
    pass


class HospitalRead(HospitalBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserBase(BaseModel):
    hospital_id: int
    name: str
    email: str
    role: UserRole


class UserCreate(UserBase):
    pass


class UserRead(UserBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PatientBase(BaseModel):
    hospital_id: int
    medical_record_number: str
    name: str
    age: int
    sex: str
    diagnoses: list[str] = Field(default_factory=list)
    allergies: list[dict[str, object]] = Field(default_factory=list)
    relevant_labs: list[dict[str, object]] = Field(default_factory=list)
    active_medications: list[dict[str, object]] = Field(default_factory=list)


class PatientCreate(PatientBase):
    pass


class PatientRead(PatientBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MedicationBase(BaseModel):
    generic_name: str
    brand_name: str = ""
    dosage_form: str
    strength: str
    interaction_tags: list[str] = Field(default_factory=list)
    contraindication_tags: list[str] = Field(default_factory=list)


class MedicationCreate(MedicationBase):
    pass


class MedicationRead(MedicationBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PrescriptionItemBase(BaseModel):
    medication_id: int
    dose: str
    unit: str = "mg"
    frequency: str
    duration: str
    route: str
    instructions: str = ""


class PrescriptionItemCreate(PrescriptionItemBase):
    prescription_id: int


class PrescriptionItemRead(PrescriptionItemBase):
    id: int
    prescription_id: int

    model_config = ConfigDict(from_attributes=True)


class PrescriptionBase(BaseModel):
    patient_id: int
    doctor_id: int
    hospital_id: int
    status: PrescriptionStatus = PrescriptionStatus.DRAFT
    clinical_notes: str = ""


class PrescriptionCreate(PrescriptionBase):
    items: list[PrescriptionItemBase] = Field(default_factory=list, min_length=1)


class PrescriptionRead(PrescriptionBase):
    id: int
    last_review_signature: str | None
    last_review_run_id: str | None
    last_reviewed_at: datetime | None
    created_at: datetime
    finalised_at: datetime | None
    items: list[PrescriptionItemRead] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ClinicalAlertBase(BaseModel):
    prescription_id: int
    prescription_item_id: int | None = None
    alert_type: str
    severity: AlertSeverity
    title: str
    technical_reason: str
    clinician_explanation: str
    recommendation: str
    confidence: float
    decision: str | None = None
    review_run_id: str | None = None
    is_blocking: bool = True
    evidence_source: list[dict[str, object]] = Field(default_factory=list)
    status: AlertStatus = AlertStatus.OPEN


class ClinicalAlertCreate(ClinicalAlertBase):
    pass


class ClinicalAlertRead(ClinicalAlertBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OverrideBase(BaseModel):
    alert_id: int
    doctor_id: int
    decision: OverrideDecision
    reason_code: str
    reason_text: str


class OverrideCreate(OverrideBase):
    pass


class OverrideRead(OverrideBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AgentEventBase(BaseModel):
    run_id: str
    correlation_id: str
    parent_event_id: int | None = None
    prescription_id: int | None = None
    hospital_id: int
    agent_name: str
    event_type: AgentEventType
    execution_status: AgentExecutionStatus
    review_signature: str | None = None
    input_summary: dict[str, object] = Field(default_factory=dict)
    observation: str = ""
    decision: str = ""
    action: str = ""
    explanation: str = ""
    confidence: float | None = None
    evidence_references: list[dict[str, object]] = Field(default_factory=list)
    started_at: datetime | None = None
    completed_at: datetime | None = None


class AgentEventCreate(AgentEventBase):
    pass


class AgentEventRead(AgentEventBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PatientSummaryRead(PatientRead):
    prototype_label: str = "Synthetic patient data for prototype use only."


class HospitalSummaryRead(BaseModel):
    id: int
    name: str
    code: str
    region: str

    model_config = ConfigDict(from_attributes=True)


class PrescriptionListItemRead(BaseModel):
    id: int
    status: PrescriptionStatus
    clinical_notes: str
    created_at: datetime
    finalised_at: datetime | None
    last_review_run_id: str | None
    blocking_alert_count: int = 0
    item_summary: list[str] = Field(default_factory=list)


class PatientDetailRead(PatientRead):
    hospital: HospitalSummaryRead
    existing_prescriptions: list[PrescriptionListItemRead] = Field(default_factory=list)
    prototype_label: str = "Synthetic patient detail for prototype use only."


class MedicationSummaryRead(MedicationRead):
    prototype_label: str = "Simulated medication catalogue for decision-support demonstration only."


class DoctorIdentityRead(BaseModel):
    id: int
    name: str
    email: str
    hospital: HospitalSummaryRead
    prototype_label: str = "Prototype doctor identity for seeded demo use only."

    model_config = ConfigDict(from_attributes=True)


class PrototypeContextRead(BaseModel):
    doctor_header_name: str
    recommended_doctor_id_env_var: str
    doctors: list[DoctorIdentityRead] = Field(default_factory=list)
    prototype_label: str = "Prototype doctor resolution endpoint. Not an authentication system."


class PharmacistIdentityRead(BaseModel):
    id: int
    name: str
    email: str
    hospital: HospitalSummaryRead
    prototype_label: str = "Prototype pharmacist identity for seeded demo use only."

    model_config = ConfigDict(from_attributes=True)


class PharmacyPrototypeContextRead(BaseModel):
    pharmacist_header_name: str
    recommended_pharmacist_id_env_var: str
    pharmacists: list[PharmacistIdentityRead] = Field(default_factory=list)
    prototype_label: str = "Prototype pharmacist resolution endpoint. Not an authentication system."


class PrototypeAccessUserRead(BaseModel):
    id: int
    name: str
    email: str
    role: UserRole

    model_config = ConfigDict(from_attributes=True)


class PrototypeAccessHospitalRead(BaseModel):
    id: int
    name: str
    code: str
    region: str
    users: list[PrototypeAccessUserRead] = Field(default_factory=list)


class PrototypeAccessRead(BaseModel):
    prototype_label: str = "Prototype role access - production authentication is not implemented."
    hospitals: list[PrototypeAccessHospitalRead] = Field(default_factory=list)
    role_headers: dict[str, str] = Field(
        default_factory=lambda: {
            "DOCTOR": "X-Doctor-Id",
            "PHARMACIST": "X-Pharmacist-Id",
            "FEDERATION_ADMIN": "X-Federation-Admin-Id",
            "HOSPITAL_ADMIN": "X-Hospital-Operator-Id",
        }
    )


class DashboardPrescriptionRead(BaseModel):
    id: int
    patient_name: str
    status: PrescriptionStatus
    created_at: datetime
    blocking_alert_count: int


class DashboardAlertRead(BaseModel):
    id: int
    prescription_id: int
    title: str
    severity: AlertSeverity
    status: AlertStatus


class DashboardRead(BaseModel):
    doctor: DoctorIdentityRead
    patient_queue: list[PatientSummaryRead] = Field(default_factory=list)
    recent_prescriptions: list[DashboardPrescriptionRead] = Field(default_factory=list)
    high_risk_alerts: list[DashboardAlertRead] = Field(default_factory=list)
    near_miss_placeholder_metric: str
    federation_model_version_placeholder: str
    prototype_label: str = "Simulated doctor dashboard data. Not for clinical use."


class PrescriptionCreateRequest(BaseModel):
    patient_id: int
    clinical_notes: str = ""


class PrescriptionItemUpsertRequest(BaseModel):
    medication_id: int
    dose: str
    unit: str = "mg"
    frequency: str
    duration: str
    route: str
    instructions: str = ""


class PrescriptionItemPatchRequest(BaseModel):
    medication_id: int | None = None
    dose: str | None = None
    unit: str | None = None
    frequency: str | None = None
    duration: str | None = None
    route: str | None = None
    instructions: str | None = None


class PrescriptionReviewRequest(BaseModel):
    force_refresh: bool = False


class AlertAcknowledgeRequest(BaseModel):
    note: str = "Doctor acknowledged prototype alert."


class AlertOverrideRequest(BaseModel):
    decision: OverrideDecision = OverrideDecision.CONTINUE_WITH_OVERRIDE
    reason_code: str
    reason_text: str


class FinalisePrescriptionRequest(BaseModel):
    confirmation_note: str = "Doctor confirmed finalisation."


class PrototypeRenalEvidenceRequest(BaseModel):
    value: str
    collected_at: datetime
    note: str
    recent: bool = True


class PrototypeEvidenceResponse(BaseModel):
    patient: PatientDetailRead
    invalidated_prescription_ids: list[int] = Field(default_factory=list)
    prototype_label: str = "Prototype patient evidence was recorded and requires a new review."


class AgentRunSummary(BaseModel):
    run_id: str
    correlation_id: str
    prescription_id: int
    review_signature: str
    prototype_label: str
    requires_clinician_review: bool
    finalisation_blocked: bool
    alerts: list[ClinicalAlertRead]
    explanation: str
    evidence_summary: dict[str, object]
    missing_evidence: list[str] = Field(default_factory=list)
    agent_sequence: list[str] = Field(default_factory=list)
    orchestration: dict[str, object] = Field(default_factory=dict)


class AgentRunDetail(BaseModel):
    run_id: str
    correlation_id: str
    prescription_id: int
    events: list[AgentEventRead]
    alerts: list[ClinicalAlertRead]
    prototype_label: str


class CounterfactualFindingRead(BaseModel):
    alert_type: str
    title: str
    severity: AlertSeverity
    recommendation: str
    blocking: bool


class CounterfactualMedicationRead(BaseModel):
    prescription_item_id: int
    current_medication: str
    candidate_alternative: str
    original_deterministic_findings: list[CounterfactualFindingRead] = Field(default_factory=list)
    counterfactual_deterministic_findings: list[CounterfactualFindingRead] = Field(default_factory=list)
    removed_findings: list[str] = Field(default_factory=list)
    remaining_findings: list[str] = Field(default_factory=list)
    original_prototype_federated_score: float | None = None
    counterfactual_prototype_federated_score: float | None = None
    explanation: str
    limitations: list[str] = Field(default_factory=list)
    prototype_label: str = "Candidate alternative for clinician review. MedX does not recommend or prescribe medication."


class AlertActionResponse(BaseModel):
    alert: ClinicalAlertRead
    prescription: PrescriptionRead
    prototype_label: str = "Simulated prototype alert action recorded. Not for clinical use."


class ErrorResponse(BaseModel):
    detail: str


class PharmacistReviewBase(BaseModel):
    prescription_id: int
    pharmacist_id: int
    hospital_id: int
    status: PharmacistReviewStatus
    decision: PharmacistDecision | None = None
    notes: str = ""
    acknowledgement_reason: str = ""
    started_at: datetime | None = None
    completed_at: datetime | None = None


class PharmacistReviewRead(PharmacistReviewBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PharmacistInterventionBase(BaseModel):
    pharmacist_review_id: int
    prescription_id: int
    alert_id: int | None = None
    intervention_type: InterventionType
    severity: AlertSeverity
    reason_code: str
    description: str
    recommended_change: str = ""
    doctor_contacted: bool = False
    accepted_by_doctor: bool | None = None


class PharmacistInterventionCreate(PharmacistInterventionBase):
    idempotency_key: str | None = None


class PharmacistInterventionRead(PharmacistInterventionBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NearMissBase(BaseModel):
    hospital_id: int
    patient_id: int
    prescription_id: int
    pharmacist_review_id: int
    alert_id: int | None = None
    event_type: str
    severity: AlertSeverity
    detection_source: NearMissDetectionSource
    description: str
    potential_harm: str
    prevented_action: str
    contributing_factors: list[str] = Field(default_factory=list)
    outcome_status: NearMissOutcomeStatus
    learning_status: str = "PENDING"


class NearMissCreate(NearMissBase):
    idempotency_key: str | None = None


class NearMissRead(NearMissBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LocalLearningEvidenceBase(BaseModel):
    hospital_id: int
    source_type: LearningEvidenceSourceType
    source_id: int
    prescription_id: int
    alert_type: str = ""
    medication_context: dict[str, object] = Field(default_factory=dict)
    risk_features: list[str] = Field(default_factory=list)
    clinician_action: str = ""
    pharmacist_action: str = ""
    outcome_label: LearningEvidenceLabel
    near_miss_label: bool = False
    learning_weight: float
    evidence_version: str = "local-evidence-v1"


class LocalLearningEvidenceRead(LocalLearningEvidenceBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PharmacyQueueItemRead(BaseModel):
    review_id: int
    prescription_id: int
    patient_name: str
    doctor_name: str
    medications: list[str] = Field(default_factory=list)
    highest_alert_severity: AlertSeverity | None = None
    doctor_action: str
    override_status: str
    review_status: PharmacistReviewStatus
    waiting_since: datetime
    federated_evidence_used: bool
    fallback_used: bool
    priority: str
    prototype_label: str = "Synthetic pharmacist queue item. Not for clinical use."


class PharmacyQueueResponse(BaseModel):
    pharmacist: DoctorIdentityRead
    queue: list[PharmacyQueueItemRead] = Field(default_factory=list)
    categories: dict[str, int] = Field(default_factory=dict)
    prototype_label: str = "Prototype pharmacist queue. Simulated workflow only."


class PharmacyReviewDetailRead(BaseModel):
    review: PharmacistReviewRead
    prescription: PrescriptionRead
    patient: PatientDetailRead
    alerts: list[ClinicalAlertRead] = Field(default_factory=list)
    doctor_overrides: list[OverrideRead] = Field(default_factory=list)
    agent_run: AgentRunDetail | None = None
    interventions: list[PharmacistInterventionRead] = Field(default_factory=list)
    near_misses: list[NearMissRead] = Field(default_factory=list)
    local_learning_evidence: list[LocalLearningEvidenceRead] = Field(default_factory=list)
    prototype_label: str = "Prototype pharmacist review detail. Not for clinical use."


class PharmacyActionRequest(BaseModel):
    notes: str = ""
    acknowledgement_reason: str = ""


class PharmacyHoldRequest(BaseModel):
    reason: str
    notes: str = ""
    alert_id: int | None = None


class PharmacyModificationRequest(BaseModel):
    reason_code: str
    requested_change: str
    notes: str = ""
    alert_id: int | None = None
    intervention_id: int | None = None


class PharmacyReviewActionResponse(BaseModel):
    review: PharmacistReviewRead
    prescription: PrescriptionRead
    prototype_label: str = "Prototype pharmacist action recorded. Not for clinical use."


class AuditTimelineEventRead(BaseModel):
    timestamp: datetime
    event_type: str
    actor: str
    status: str
    title: str
    detail: str
    run_id: str | None = None
    priority: str = "ROUTINE"


class AuditTimelineRead(BaseModel):
    prescription_id: int
    events: list[AuditTimelineEventRead] = Field(default_factory=list)
    prototype_label: str = "Prototype audit timeline assembled from immutable workflow events."
