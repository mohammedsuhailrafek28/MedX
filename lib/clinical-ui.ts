import type {
  AgentEvent,
  AgentExecutionStatus,
  AgentRunSummary,
  AlertSeverity,
  ClinicalAlert,
  DoctorIdentity,
  PharmacistReviewStatus,
  PharmacyQueueItem,
  MedicationSummary,
  PatientDetail,
  PatientSummary,
  Prescription,
  PrescriptionStatus,
} from "@/lib/clinical-api";

export type Tone = "mint" | "blue" | "amber" | "rose" | "neutral" | "slate";

export type ClinicalTagTone = "critical" | "warning" | "verified" | "blue" | "muted";

/** Maps the legacy dark-theme `Tone` scale onto the Stage 10 clinical light-theme tag colors. */
export function clinicalTagTone(tone: Tone): ClinicalTagTone {
  if (tone === "rose") return "critical";
  if (tone === "amber") return "warning";
  if (tone === "mint") return "verified";
  if (tone === "blue") return "blue";
  return "muted";
}

// Shared MedX Clinical Intelligence button/input styling (Stage 10 productization).
// Centralized here — not a component — because every surface composes these
// classes directly onto whichever native element fits (Link, button, a),
// matching the convention already used across the landing/access/doctor pages.
export const clinicalButtonPrimary =
  "inline-flex items-center justify-center rounded border border-clinical-navy bg-clinical-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-clinical-blue disabled:cursor-not-allowed disabled:opacity-50";

export const clinicalButtonSecondary =
  "inline-flex items-center justify-center rounded border border-clinical-border px-5 py-2.5 text-sm font-semibold text-clinical-ink transition hover:border-clinical-blue hover:text-clinical-blue disabled:cursor-not-allowed disabled:opacity-50";

export const clinicalInput =
  "w-full rounded border border-clinical-border bg-clinical-surface px-4 py-2.5 text-sm text-clinical-ink outline-none transition focus:border-clinical-blue";

/** Maps backend alert severity onto ClinicalSummaryCard's ClinicalSeverity union ("critical" | "warning" | "verified" | "neutral"). */
export function alertSeverityToClinical(severity: AlertSeverity): "critical" | "warning" | "verified" | "neutral" {
  if (severity === "CRITICAL" || severity === "HIGH") return "critical";
  if (severity === "MEDIUM") return "warning";
  return "neutral";
}

export function severityTone(severity: AlertSeverity): Tone {
  if (severity === "CRITICAL") return "rose";
  if (severity === "HIGH") return "amber";
  if (severity === "MEDIUM") return "blue";
  return "neutral";
}

export function executionTone(status: AgentExecutionStatus): Tone {
  if (status === "FAILED") return "rose";
  if (status === "TIMED_OUT") return "rose";
  if (status === "ABSTAINED") return "amber";
  if (status === "SKIPPED") return "slate";
  if (status === "COMPLETED") return "mint";
  if (status === "RUNNING") return "blue";
  return "neutral";
}

export function statusTone(status: PrescriptionStatus): Tone {
  if (status === "FINALISED") return "blue";
  if (status === "PHARMACY_REVIEW") return "blue";
  if (status === "PHARMACY_HELD" || status === "MODIFICATION_REQUESTED") return "amber";
  if (status === "READY_TO_DISPENSE" || status === "DISPENSED") return "mint";
  if (status === "ALERTED") return "amber";
  if (status === "OVERRIDDEN") return "blue";
  if (status === "UNDER_REVIEW") return "blue";
  return "neutral";
}

export function prescriptionWorkflowLabel(status: PrescriptionStatus) {
  const labels: Record<PrescriptionStatus, string> = {
    DRAFT: "Draft",
    UNDER_REVIEW: "Under MedX review",
    ALERTED: "Clinical alert active",
    APPROVED: "Doctor approved",
    OVERRIDDEN: "Doctor override recorded",
    FINALISED: "Doctor finalised",
    PHARMACY_REVIEW: "Pending pharmacy verification",
    PHARMACY_HELD: "Pharmacy held",
    MODIFICATION_REQUESTED: "Modification requested",
    READY_TO_DISPENSE: "Ready to dispense",
    DISPENSED: "Dispensed",
    CANCELLED: "Cancelled",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}

export function pharmacyReviewTone(status: PharmacistReviewStatus): Tone {
  if (status === "DISPENSED" || status === "READY_TO_DISPENSE") return "mint";
  if (status === "HELD" || status === "MODIFICATION_REQUESTED") return "amber";
  if (status === "FAILED") return "rose";
  if (status === "ACTIVE" || status === "APPROVED") return "blue";
  return "slate";
}

export function allergyRiskMarker(patient: PatientSummary | PatientDetail) {
  if (patient.allergies.length === 0) return "No allergy data";
  return patient.allergies.some((entry) => String(entry.substance ?? "").trim())
    ? `${patient.allergies.length} allergy flag${patient.allergies.length > 1 ? "s" : ""}`
    : "No recorded allergy flag";
}

export function activeMedicationCount(patient: PatientSummary | PatientDetail) {
  return patient.active_medications.length;
}

export function conciseRiskMarker(patient: PatientSummary | PatientDetail) {
  const diagnoses = patient.diagnoses.map((diagnosis) => diagnosis.toLowerCase());
  const activeMedications = patient.active_medications.map((entry) => String(entry.name ?? "").toLowerCase());
  if (diagnoses.some((diagnosis) => diagnosis.includes("kidney")) && activeMedications.includes("warfarin")) {
    return "Renal and anticoagulant context";
  }
  if (patient.allergies.some((entry) => String(entry.substance ?? "").toLowerCase().includes("amoxicillin"))) {
    return "Recorded antibiotic allergy";
  }
  return "Prototype review available";
}

export function patientClinicalWarnings(patient: PatientDetail) {
  const warnings: string[] = [];
  if (patient.diagnoses.some((diagnosis) => diagnosis.toLowerCase().includes("kidney"))) {
    warnings.push("Chronic kidney disease requires closer medication review.");
  }
  if (patient.active_medications.some((entry) => String(entry.name ?? "").toLowerCase() === "warfarin")) {
    warnings.push("Active warfarin use increases interaction sensitivity.");
  }
  if (patient.allergies.some((entry) => String(entry.substance ?? "").toLowerCase().includes("amoxicillin"))) {
    warnings.push("Recorded amoxicillin allergy is visible in the chart.");
  }
  if (
    patient.relevant_labs.some(
      (entry) => String(entry.name ?? "").toLowerCase() === "egfr" && entry.recent !== true
    )
  ) {
    warnings.push("Recent renal confirmation is still missing in the prototype data.");
  }
  return warnings;
}

export function medicationLabel(medication: MedicationSummary) {
  return `${medication.generic_name} ${medication.strength}`;
}

export function alertMissingEvidence(alert: ClinicalAlert) {
  if (alert.recommendation !== "REQUEST_INFORMATION" && alert.recommendation !== "ABSTAIN_AND_REFER") {
    return [];
  }
  const lowerReason = `${alert.title} ${alert.technical_reason}`.toLowerCase();
  const findings: string[] = [];
  if (lowerReason.includes("renal")) findings.push("Recent renal confirmation");
  if (lowerReason.includes("allergy")) findings.push("Allergy information");
  if (lowerReason.includes("frequency")) findings.push("Frequency");
  if (lowerReason.includes("duration")) findings.push("Duration");
  if (lowerReason.includes("dose")) findings.push("Dose");
  return findings;
}

export function alertEvidenceSummary(alert: ClinicalAlert) {
  const simulatedSource = alert.evidence_source.find(
    (entry) => entry.evidence_type === "simulated_federated_prototype"
  );
  return {
    simulatedSource,
    limitations: Array.isArray(simulatedSource?.limitations)
      ? simulatedSource.limitations.map((entry) => String(entry))
      : [],
  };
}

export function finalisationBlockers(prescription: Prescription, alerts: ClinicalAlert[]) {
  const reasons: string[] = [];
  if (["PHARMACY_REVIEW", "PHARMACY_HELD", "MODIFICATION_REQUESTED", "READY_TO_DISPENSE", "DISPENSED"].includes(prescription.status)) {
    reasons.push(`Doctor finalisation is complete; current downstream state is ${prescriptionWorkflowLabel(prescription.status)}.`);
  }
  if (!prescription.last_review_run_id) reasons.push("Run a MedX review before finalising.");
  if (prescription.status === "UNDER_REVIEW") reasons.push("Review is still running.");

  const activeBlockingAlerts = alerts.filter(
    (alert) => alert.is_blocking && !["RESOLVED", "OVERRIDDEN"].includes(alert.status)
  );
  if (activeBlockingAlerts.some((alert) => alert.recommendation === "REQUEST_INFORMATION")) {
    reasons.push("Provide missing evidence and repeat the review.");
  }
  if (activeBlockingAlerts.some((alert) => ["HIGH", "CRITICAL"].includes(alert.severity))) {
    reasons.push("Resolve or override every high-severity blocking alert.");
  }
  return reasons;
}

export function canFinalisePrescription(prescription: Prescription, alerts: ClinicalAlert[]) {
  if (["FINALISED", "PHARMACY_REVIEW", "PHARMACY_HELD", "MODIFICATION_REQUESTED", "READY_TO_DISPENSE", "DISPENSED", "CANCELLED"].includes(prescription.status)) return false;
  return finalisationBlockers(prescription, alerts).length === 0;
}

export function timelineDescription(event: AgentEvent) {
  return `${event.agent_name} ${event.event_type.toLowerCase().replaceAll("_", " ")}`;
}

export function groupAgentActivity(events: AgentEvent[]) {
  return events.slice(-8).reverse();
}

export function latestPrescriptionForPatient(patientId: number, prescriptions: { id: number; patient_name?: string; status: PrescriptionStatus }[]) {
  return prescriptions.find((entry) => entry.id === patientId) ?? null;
}

export function buildReviewProgress(run: AgentRunSummary | null) {
  const sequence =
    run?.agent_sequence ??
    ["initial_safety_agent", "context_agent", "learning_agent", "final_safety_agent", "explainability_agent"];
  return sequence.map((step) => ({
    key: step,
    label: step
      .replaceAll("_", " ")
      .replace(/\b\w/g, (character) => character.toUpperCase())
      .replace("Agent", "Agent"),
  }));
}

export function doctorDisplayName(doctor: DoctorIdentity | null) {
  if (!doctor) return "Prototype doctor";
  return doctor.name;
}

export type ActorKind = "doctor" | "pharmacist" | "agent" | "system";

// event_type is the authoritative field here, never the actor display name:
// pharmacy-lifecycle agent events store the acting clinician's name in the
// same `agent_name` column that orchestration events store an agent
// identifier in (see backend/app/services/pharmacy.py `_record_event`), so
// name-matching would misclassify a pharmacist as an "agent".
const DOCTOR_EVENT_TYPES = new Set(["PRESCRIPTION_CREATED", "DOCTOR_OVERRIDE"]);

const PHARMACIST_EVENT_TYPES = new Set([
  "PHARMACY_REVIEW",
  "PHARMACY_REVIEW_CREATED",
  "PHARMACY_REVIEW_STARTED",
  "PHARMACY_REVIEW_APPROVED",
  "PHARMACY_REVIEW_HELD",
  "MODIFICATION_REQUESTED",
  "PHARMACIST_INTERVENTION",
  "PHARMACIST_INTERVENTION_RECORDED",
  "NEAR_MISS",
  "NEAR_MISS_RECORDED",
]);

const AGENT_EVENT_TYPES = new Set([
  "ORCHESTRATION_STARTED",
  "ORCHESTRATION_COMPLETED",
  "INITIAL_SAFETY_ASSESSMENT_COMPLETED",
  "CONTEXT_ASSESSMENT_STARTED",
  "CONTEXT_ASSESSMENT_COMPLETED",
  "SAFETY_ASSESSMENT_STARTED",
  "SAFETY_ASSESSMENT_COMPLETED",
  "LEARNING_SIGNAL_RETRIEVED",
  "FEDERATED_EVIDENCE_RETRIEVED",
  "FINAL_SAFETY_ASSESSMENT_COMPLETED",
  "EXPLAINABILITY_GENERATED",
  "LOCAL_LEARNING_EVIDENCE",
  "LOCAL_LEARNING_EVIDENCE_CREATED",
]);

/**
 * Classifies WHO/WHAT produced a real trace/audit event from its backend
 * `event_type`. Unrecognized event types fall back to "system" rather than
 * guessing — cosmetic-only, never changes event ordering, content, or data.
 */
export function deriveActorKind(eventType: string): ActorKind {
  const normalized = eventType.toUpperCase();
  if (DOCTOR_EVENT_TYPES.has(normalized)) return "doctor";
  if (PHARMACIST_EVENT_TYPES.has(normalized)) return "pharmacist";
  if (AGENT_EVENT_TYPES.has(normalized)) return "agent";
  return "system";
}

export type PharmacyQueueFilter = "ALL" | "PENDING_REVIEW" | "HIGH_RISK" | "READY_TO_DISPENSE" | "HELD";

/**
 * Mirrors the exact predicates the backend uses to build `queue.categories`
 * counts (see backend/app/services/pharmacy.py `list_queue`), so a quick
 * filter always shows precisely the items the matching stat tile counted —
 * never an invented category.
 */
export function matchesPharmacyQueueFilter(
  item: Pick<PharmacyQueueItem, "review_status" | "priority">,
  filter: PharmacyQueueFilter
) {
  if (filter === "PENDING_REVIEW") return item.review_status === "CREATED";
  if (filter === "HIGH_RISK") return item.priority === "CRITICAL";
  if (filter === "READY_TO_DISPENSE") return item.review_status === "READY_TO_DISPENSE";
  if (filter === "HELD") return item.review_status === "HELD";
  return true;
}
