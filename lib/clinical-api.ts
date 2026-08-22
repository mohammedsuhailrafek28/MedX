import { resolveMedxApiBase } from "@/lib/api-base";

export const MEDX_API_BASE = resolveMedxApiBase();
export const MEDX_DOCTOR_ID_ENV = process.env.NEXT_PUBLIC_MEDX_DOCTOR_ID ?? "";
export const MEDX_PHARMACIST_ID_ENV = process.env.NEXT_PUBLIC_MEDX_PHARMACIST_ID ?? "";

export class ClinicalApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ClinicalApiError";
    this.status = status;
    this.detail = detail;
  }

  get isConflict() {
    return this.status === 409;
  }
}

export type HospitalSummary = {
  id: number;
  name: string;
  code: string;
  region: string;
};

export type DoctorIdentity = {
  id: number;
  name: string;
  email: string;
  hospital: HospitalSummary;
  prototype_label: string;
};

export type PrototypeContextResponse = {
  doctor_header_name: string;
  recommended_doctor_id_env_var: string;
  doctors: DoctorIdentity[];
  prototype_label: string;
};

export type PharmacistIdentity = {
  id: number;
  name: string;
  email: string;
  hospital: HospitalSummary;
  prototype_label: string;
};

export type PharmacyPrototypeContextResponse = {
  pharmacist_header_name: string;
  recommended_pharmacist_id_env_var: string;
  pharmacists: PharmacistIdentity[];
  prototype_label: string;
};

export type PrototypeAccessUser = {
  id: number;
  name: string;
  email: string;
  role: "DOCTOR" | "PHARMACIST" | "HOSPITAL_ADMIN" | "FEDERATION_ADMIN";
};

export type PrototypeAccessHospital = HospitalSummary & {
  users: PrototypeAccessUser[];
};

export type PrototypeAccessResponse = {
  prototype_label: string;
  hospitals: PrototypeAccessHospital[];
  role_headers: Record<string, string>;
};

export type PatientSummary = {
  id: number;
  hospital_id: number;
  medical_record_number: string;
  name: string;
  age: number;
  sex: string;
  diagnoses: string[];
  allergies: Array<Record<string, unknown>>;
  relevant_labs: Array<Record<string, unknown>>;
  active_medications: Array<Record<string, unknown>>;
  created_at: string;
  prototype_label: string;
};

export type PrescriptionListItem = {
  id: number;
  status: PrescriptionStatus;
  clinical_notes: string;
  created_at: string;
  finalised_at: string | null;
  last_review_run_id: string | null;
  blocking_alert_count: number;
  item_summary: string[];
};

export type PatientDetail = PatientSummary & {
  hospital: HospitalSummary;
  existing_prescriptions: PrescriptionListItem[];
};

export type MedicationSummary = {
  id: number;
  generic_name: string;
  brand_name: string;
  dosage_form: string;
  strength: string;
  interaction_tags: string[];
  contraindication_tags: string[];
  created_at: string;
  prototype_label: string;
};

export type PrescriptionStatus =
  | "DRAFT"
  | "UNDER_REVIEW"
  | "ALERTED"
  | "APPROVED"
  | "OVERRIDDEN"
  | "FINALISED"
  | "PHARMACY_REVIEW"
  | "PHARMACY_HELD"
  | "MODIFICATION_REQUESTED"
  | "READY_TO_DISPENSE"
  | "DISPENSED"
  | "CANCELLED";

export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type AlertStatus = "OPEN" | "ACCEPTED" | "OVERRIDDEN" | "DISMISSED" | "RESOLVED";
export type OverrideDecision = "CONTINUE_WITH_OVERRIDE" | "MODIFY_PRESCRIPTION" | "CANCEL_PRESCRIPTION";
export type AgentExecutionStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "ABSTAINED"
  | "SKIPPED"
  | "TIMED_OUT";

export type PrescriptionItem = {
  id: number;
  prescription_id: number;
  medication_id: number;
  dose: string;
  unit: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
};

export type Prescription = {
  id: number;
  patient_id: number;
  doctor_id: number;
  hospital_id: number;
  status: PrescriptionStatus;
  clinical_notes: string;
  last_review_signature: string | null;
  last_review_run_id: string | null;
  last_reviewed_at: string | null;
  created_at: string;
  finalised_at: string | null;
  items: PrescriptionItem[];
};

export type ClinicalAlert = {
  id: number;
  prescription_id: number;
  prescription_item_id: number | null;
  alert_type: string;
  severity: AlertSeverity;
  title: string;
  technical_reason: string;
  clinician_explanation: string;
  recommendation: string;
  confidence: number;
  decision: string | null;
  review_run_id: string | null;
  is_blocking: boolean;
  evidence_source: Array<Record<string, unknown>>;
  status: AlertStatus;
  created_at: string;
};

export type AgentEvent = {
  id: number;
  run_id: string;
  correlation_id: string;
  parent_event_id: number | null;
  prescription_id: number | null;
  hospital_id: number;
  agent_name: string;
  event_type: string;
  execution_status: AgentExecutionStatus;
  review_signature: string | null;
  input_summary: Record<string, unknown>;
  observation: string;
  decision: string;
  action: string;
  explanation: string;
  confidence: number | null;
  evidence_references: Array<Record<string, unknown>>;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type AgentRunSummary = {
  run_id: string;
  correlation_id: string;
  prescription_id: number;
  review_signature: string;
  prototype_label: string;
  requires_clinician_review: boolean;
  finalisation_blocked: boolean;
  alerts: ClinicalAlert[];
  explanation: string;
  evidence_summary: Record<string, unknown>;
  missing_evidence: string[];
  agent_sequence: string[];
  orchestration?: Record<string, unknown>;
};

export type AgentRunDetail = {
  run_id: string;
  correlation_id: string;
  prescription_id: number;
  events: AgentEvent[];
  alerts: ClinicalAlert[];
  prototype_label: string;
};

export type PharmacistReviewStatus =
  | "CREATED"
  | "ACTIVE"
  | "APPROVED"
  | "HELD"
  | "MODIFICATION_REQUESTED"
  | "READY_TO_DISPENSE"
  | "DISPENSED"
  | "FAILED";

export type PharmacistDecision =
  | "APPROVE"
  | "HOLD"
  | "REQUEST_MODIFICATION"
  | "REJECT"
  | "DISPENSE"
  | "READY_TO_DISPENSE";

export type PharmacyQueueItem = {
  review_id: number;
  prescription_id: number;
  patient_name: string;
  doctor_name: string;
  medications: string[];
  highest_alert_severity: AlertSeverity | null;
  doctor_action: string;
  override_status: string;
  review_status: PharmacistReviewStatus;
  waiting_since: string;
  federated_evidence_used: boolean;
  fallback_used: boolean;
  priority: string;
  prototype_label: string;
};

export type PharmacyQueueResponse = {
  pharmacist: PharmacistIdentity;
  queue: PharmacyQueueItem[];
  categories: Record<string, number>;
  prototype_label: string;
};

export type PharmacistReview = {
  id: number;
  prescription_id: number;
  pharmacist_id: number;
  hospital_id: number;
  status: PharmacistReviewStatus;
  decision: PharmacistDecision | null;
  notes: string;
  acknowledgement_reason: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PharmacistIntervention = {
  id: number;
  pharmacist_review_id: number;
  prescription_id: number;
  alert_id: number | null;
  intervention_type: string;
  severity: AlertSeverity;
  reason_code: string;
  description: string;
  recommended_change: string;
  doctor_contacted: boolean;
  accepted_by_doctor: boolean | null;
  created_at: string;
};

export type NearMiss = {
  id: number;
  hospital_id: number;
  patient_id: number;
  prescription_id: number;
  pharmacist_review_id: number;
  alert_id: number | null;
  event_type: string;
  severity: AlertSeverity;
  detection_source: string;
  description: string;
  potential_harm: string;
  prevented_action: string;
  contributing_factors: string[];
  outcome_status: string;
  learning_status: string;
  created_at: string;
};

export type LocalLearningEvidence = {
  id: number;
  hospital_id: number;
  source_type: string;
  source_id: number;
  prescription_id: number;
  alert_type: string;
  medication_context: Record<string, unknown>;
  risk_features: string[];
  clinician_action: string;
  pharmacist_action: string;
  outcome_label: string;
  near_miss_label: boolean;
  learning_weight: number;
  evidence_version: string;
  created_at: string;
};

export type PharmacyReviewDetail = {
  review: PharmacistReview;
  prescription: Prescription;
  patient: PatientDetail;
  alerts: ClinicalAlert[];
  doctor_overrides: Array<{
    id: number;
    alert_id: number;
    doctor_id: number;
    decision: OverrideDecision;
    reason_code: string;
    reason_text: string;
    created_at: string;
  }>;
  agent_run: AgentRunDetail | null;
  interventions: PharmacistIntervention[];
  near_misses: NearMiss[];
  local_learning_evidence: LocalLearningEvidence[];
  prototype_label: string;
};

export type AuditTimelineEvent = {
  timestamp: string;
  event_type: string;
  actor: string;
  status: string;
  title: string;
  detail: string;
  run_id: string | null;
  priority: string;
};

export type AuditTimeline = {
  prescription_id: number;
  events: AuditTimelineEvent[];
  prototype_label: string;
};

export type DashboardPrescription = {
  id: number;
  patient_name: string;
  status: PrescriptionStatus;
  created_at: string;
  blocking_alert_count: number;
};

export type DashboardAlert = {
  id: number;
  prescription_id: number;
  title: string;
  severity: AlertSeverity;
  status: AlertStatus;
};

export type ClinicalDashboard = {
  doctor: DoctorIdentity;
  patient_queue: PatientSummary[];
  recent_prescriptions: DashboardPrescription[];
  high_risk_alerts: DashboardAlert[];
  near_miss_placeholder_metric: string;
  federation_model_version_placeholder: string;
  prototype_label: string;
};

export type PrototypeEvidenceResponse = {
  patient: PatientDetail;
  invalidated_prescription_ids: number[];
  prototype_label: string;
};

export type CounterfactualMedication = {
  prescription_item_id: number;
  current_medication: string;
  candidate_alternative: string;
  original_deterministic_findings: Array<Record<string, unknown>>;
  counterfactual_deterministic_findings: Array<Record<string, unknown>>;
  removed_findings: string[];
  remaining_findings: string[];
  original_prototype_federated_score: number | null;
  counterfactual_prototype_federated_score: number | null;
  explanation: string;
  limitations: string[];
  prototype_label: string;
};

type Fetcher = typeof fetch;

function safeParseDoctorId(value: string | undefined | null) {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function resolvePrototypeDoctor(context: PrototypeContextResponse) {
  return context.doctors.find((doctor) => doctor.email === "anika.rao@medx-demo.local") ?? context.doctors[0] ?? null;
}

export function resolvePrototypePharmacist(context: PharmacyPrototypeContextResponse) {
  return context.pharmacists.find((pharmacist) => pharmacist.email === "priya.menon@medx-demo.local") ?? context.pharmacists[0] ?? null;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const isJson = response.headers.get("content-type")?.includes("application/json");
  if (!response.ok) {
    if (isJson) {
      const payload = (await response.json()) as { detail?: string };
      throw new ClinicalApiError(response.status, payload.detail ?? `API returned ${response.status}`);
    }
    throw new ClinicalApiError(response.status, `API returned ${response.status}`);
  }
  if (!isJson) {
    throw new ClinicalApiError(response.status, "Expected a JSON response from the clinical API");
  }
  return (await response.json()) as T;
}

export function createClinicalApi(fetcher: Fetcher = fetch) {
  async function request<T>(path: string, options?: RequestInit, doctorId?: number): Promise<T> {
    const headers = new Headers(options?.headers ?? {});
    if (!headers.has("Content-Type") && options?.body) {
      headers.set("Content-Type", "application/json");
    }
    if (doctorId) {
      headers.set("X-Doctor-Id", String(doctorId));
    }
    const response = await fetcher(`${MEDX_API_BASE}${path}`, {
      ...options,
      headers,
      cache: "no-store",
    });
    return parseResponse<T>(response);
  }

  return {
    resolvePrototypeContext(email?: string) {
      const query = email ? `?email=${encodeURIComponent(email)}` : "";
      return request<PrototypeContextResponse>(`/api/v1/clinical/prototype-context${query}`);
    },
    resolvePharmacyPrototypeContext(email?: string) {
      const query = email ? `?email=${encodeURIComponent(email)}` : "";
      return request<PharmacyPrototypeContextResponse>(`/api/v1/clinical/pharmacy/prototype-context${query}`);
    },
    prototypeAccess() {
      return request<PrototypeAccessResponse>("/api/v1/clinical/prototype-access");
    },
    getDashboard(doctorId: number) {
      return request<ClinicalDashboard>("/api/v1/clinical/dashboard", undefined, doctorId);
    },
    listPatients(doctorId: number) {
      return request<PatientSummary[]>("/api/v1/clinical/patients", undefined, doctorId);
    },
    getPatient(doctorId: number, patientId: number) {
      return request<PatientDetail>(`/api/v1/clinical/patients/${patientId}`, undefined, doctorId);
    },
    listMedications(doctorId: number) {
      return request<MedicationSummary[]>("/api/v1/clinical/medications", undefined, doctorId);
    },
    createPrescription(doctorId: number, payload: { patient_id: number; clinical_notes: string }) {
      return request<Prescription>(
        "/api/v1/clinical/prescriptions",
        { method: "POST", body: JSON.stringify(payload) },
        doctorId
      );
    },
    getPrescription(doctorId: number, prescriptionId: number) {
      return request<Prescription>(`/api/v1/clinical/prescriptions/${prescriptionId}`, undefined, doctorId);
    },
    addPrescriptionItem(
      doctorId: number,
      prescriptionId: number,
      payload: {
        medication_id: number;
        dose: string;
        unit: string;
        frequency: string;
        duration: string;
        route: string;
        instructions: string;
      }
    ) {
      return request<PrescriptionItem>(
        `/api/v1/clinical/prescriptions/${prescriptionId}/items`,
        { method: "POST", body: JSON.stringify(payload) },
        doctorId
      );
    },
    updatePrescriptionItem(
      doctorId: number,
      prescriptionId: number,
      itemId: number,
      payload: Partial<Omit<PrescriptionItem, "id" | "prescription_id">>
    ) {
      return request<PrescriptionItem>(
        `/api/v1/clinical/prescriptions/${prescriptionId}/items/${itemId}`,
        { method: "PATCH", body: JSON.stringify(payload) },
        doctorId
      );
    },
    async deletePrescriptionItem(doctorId: number, prescriptionId: number, itemId: number) {
      const response = await fetcher(`${MEDX_API_BASE}/api/v1/clinical/prescriptions/${prescriptionId}/items/${itemId}`, {
        method: "DELETE",
        headers: { "X-Doctor-Id": String(doctorId) },
        cache: "no-store",
      });
      if (!response.ok) {
        await parseResponse(response);
      }
    },
    reviewPrescription(doctorId: number, prescriptionId: number, force_refresh = false) {
      return request<AgentRunSummary>(
        `/api/v1/clinical/prescriptions/${prescriptionId}/review`,
        { method: "POST", body: JSON.stringify({ force_refresh }) },
        doctorId
      );
    },
    prescriptionCounterfactuals(doctorId: number, prescriptionId: number) {
      return request<CounterfactualMedication[]>(
        `/api/v1/clinical/prescriptions/${prescriptionId}/counterfactuals`,
        undefined,
        doctorId
      );
    },
    finalisePrescription(doctorId: number, prescriptionId: number, confirmation_note: string) {
      return request<Prescription>(
        `/api/v1/clinical/prescriptions/${prescriptionId}/finalise`,
        { method: "POST", body: JSON.stringify({ confirmation_note }) },
        doctorId
      );
    },
    listAlerts(doctorId: number, prescriptionId: number) {
      return request<ClinicalAlert[]>(`/api/v1/clinical/prescriptions/${prescriptionId}/alerts`, undefined, doctorId);
    },
    acknowledgeAlert(doctorId: number, alertId: number, note: string) {
      return request<{ alert: ClinicalAlert; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/alerts/${alertId}/acknowledge`,
        { method: "POST", body: JSON.stringify({ note }) },
        doctorId
      );
    },
    overrideAlert(
      doctorId: number,
      alertId: number,
      payload: { decision: OverrideDecision; reason_code: string; reason_text: string }
    ) {
      return request<{ alert: ClinicalAlert; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/alerts/${alertId}/override`,
        { method: "POST", body: JSON.stringify(payload) },
        doctorId
      );
    },
    listAgentEvents(
      doctorId: number,
      filters: Partial<{ prescription_id: number; correlation_id: string; run_id: string; agent_name: string; execution_status: string }>
    ) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== null && value !== "") {
          params.set(key, String(value));
        }
      }
      const suffix = params.size > 0 ? `?${params.toString()}` : "";
      return request<AgentEvent[]>(`/api/v1/clinical/agent-events${suffix}`, undefined, doctorId);
    },
    getAgentRun(doctorId: number, runId: string) {
      return request<AgentRunDetail>(`/api/v1/clinical/agent-runs/${runId}`, undefined, doctorId);
    },
    submitPrototypeRenalEvidence(
      doctorId: number,
      patientId: number,
      payload: { value: string; collected_at: string; note: string; recent: boolean }
    ) {
      return request<PrototypeEvidenceResponse>(
        `/api/v1/clinical/patients/${patientId}/prototype-evidence/renal`,
        { method: "POST", body: JSON.stringify(payload) },
        doctorId
      );
    },
    async pharmacyRequest<T>(path: string, options?: RequestInit, pharmacistId?: number) {
      const headers = new Headers(options?.headers ?? {});
      if (!headers.has("Content-Type") && options?.body) {
        headers.set("Content-Type", "application/json");
      }
      if (pharmacistId) {
        headers.set("X-Pharmacist-Id", String(pharmacistId));
      }
      const response = await fetcher(`${MEDX_API_BASE}${path}`, {
        ...options,
        headers,
        cache: "no-store",
      });
      return parseResponse<T>(response);
    },
    getPharmacyQueue(pharmacistId: number) {
      return this.pharmacyRequest<PharmacyQueueResponse>("/api/v1/clinical/pharmacy/queue", undefined, pharmacistId);
    },
    getPharmacyReview(pharmacistId: number, reviewId: number) {
      return this.pharmacyRequest<PharmacyReviewDetail>(`/api/v1/clinical/pharmacy/reviews/${reviewId}`, undefined, pharmacistId);
    },
    startPharmacyReview(pharmacistId: number, reviewId: number) {
      return this.pharmacyRequest<{ review: PharmacistReview; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/start`,
        { method: "POST" },
        pharmacistId
      );
    },
    approvePharmacyReview(pharmacistId: number, reviewId: number, payload: { notes: string; acknowledgement_reason: string }) {
      return this.pharmacyRequest<{ review: PharmacistReview; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/approve`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    holdPharmacyReview(pharmacistId: number, reviewId: number, payload: { reason: string; notes: string; alert_id?: number | null }) {
      return this.pharmacyRequest<{ review: PharmacistReview; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/hold`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    requestPharmacyModification(
      pharmacistId: number,
      reviewId: number,
      payload: { reason_code: string; requested_change: string; notes: string; alert_id?: number | null; intervention_id?: number | null }
    ) {
      return this.pharmacyRequest<{ review: PharmacistReview; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/request-modification`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    createPharmacistIntervention(
      pharmacistId: number,
      reviewId: number,
      payload: Omit<PharmacistIntervention, "id" | "created_at">
    ) {
      return this.pharmacyRequest<PharmacistIntervention>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/interventions`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    createNearMiss(pharmacistId: number, reviewId: number, payload: Omit<NearMiss, "id" | "created_at">) {
      return this.pharmacyRequest<NearMiss>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/near-misses`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    readyToDispense(pharmacistId: number, reviewId: number, payload: { notes: string; acknowledgement_reason: string }) {
      return this.pharmacyRequest<{ review: PharmacistReview; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/ready-to-dispense`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    dispenseReview(pharmacistId: number, reviewId: number, payload: { notes: string; acknowledgement_reason: string }) {
      return this.pharmacyRequest<{ review: PharmacistReview; prescription: Prescription; prototype_label: string }>(
        `/api/v1/clinical/pharmacy/reviews/${reviewId}/dispense`,
        { method: "POST", body: JSON.stringify(payload) },
        pharmacistId
      );
    },
    getAuditTimeline(pharmacistId: number, prescriptionId: number) {
      return this.pharmacyRequest<AuditTimeline>(
        `/api/v1/clinical/prescriptions/${prescriptionId}/audit-timeline`,
        undefined,
        pharmacistId
      );
    },
    listLocalLearningEvidence(pharmacistId: number) {
      return this.pharmacyRequest<LocalLearningEvidence[]>("/api/v1/clinical/learning/local-evidence", undefined, pharmacistId);
    },
  };
}

export async function bootstrapClinicalDoctor(fetcher: Fetcher = fetch) {
  const api = createClinicalApi(fetcher);
  const configuredDoctorId = safeParseDoctorId(MEDX_DOCTOR_ID_ENV);
  if (configuredDoctorId) {
    const dashboard = await api.getDashboard(configuredDoctorId);
    return {
      doctorId: configuredDoctorId,
      source: "env" as const,
      doctor: dashboard.doctor,
      dashboard,
      context: null,
    };
  }

  const context = await api.resolvePrototypeContext("anika.rao@medx-demo.local");
  const doctor = resolvePrototypeDoctor(context);
  if (!doctor) {
    throw new ClinicalApiError(404, "No prototype doctor was available for bootstrap");
  }
  const dashboard = await api.getDashboard(doctor.id);
  return {
    doctorId: doctor.id,
    source: "prototype-context" as const,
    doctor: dashboard.doctor,
    dashboard,
    context,
  };
}

export async function bootstrapClinicalPharmacist(fetcher: Fetcher = fetch) {
  const api = createClinicalApi(fetcher);
  const configuredPharmacistId = safeParseDoctorId(MEDX_PHARMACIST_ID_ENV);
  if (configuredPharmacistId) {
    const queue = await api.getPharmacyQueue(configuredPharmacistId);
    return {
      pharmacistId: configuredPharmacistId,
      source: "env" as const,
      pharmacist: queue.pharmacist,
      queue,
      context: null,
    };
  }

  const context = await api.resolvePharmacyPrototypeContext("priya.menon@medx-demo.local");
  const pharmacist = resolvePrototypePharmacist(context);
  if (!pharmacist) {
    throw new ClinicalApiError(404, "No prototype pharmacist was available for bootstrap");
  }
  const queue = await api.getPharmacyQueue(pharmacist.id);
  return {
    pharmacistId: pharmacist.id,
    source: "prototype-context" as const,
    pharmacist: queue.pharmacist,
    queue,
    context,
  };
}
