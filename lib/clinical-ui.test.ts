import test from "node:test";
import assert from "node:assert/strict";
import {
  alertMissingEvidence,
  buildReviewProgress,
  canFinalisePrescription,
  deriveActorKind,
  finalisationBlockers,
  matchesPharmacyQueueFilter,
  pharmacyReviewTone,
  prescriptionWorkflowLabel,
  patientClinicalWarnings,
} from "@/lib/clinical-ui";
import type { ClinicalAlert, PatientDetail, Prescription } from "@/lib/clinical-api";

const demoPatient: PatientDetail = {
  id: 11,
  hospital_id: 2,
  medical_record_number: "MRN-1001",
  name: "Meera Krishnan",
  age: 68,
  sex: "F",
  diagnoses: ["Chronic Kidney Disease", "Atrial Fibrillation"],
  allergies: [],
  relevant_labs: [{ name: "eGFR", value: "42", recent: false }],
  active_medications: [{ name: "Warfarin", dose: "5 mg" }],
  created_at: "2026-08-06T09:00:00Z",
  prototype_label: "Simulated prototype",
  hospital: { id: 2, name: "South City Hospital", code: "SCH", region: "South" },
  existing_prescriptions: [],
};

const demoPrescription: Prescription = {
  id: 44,
  patient_id: 11,
  doctor_id: 12,
  hospital_id: 2,
  status: "ALERTED",
  clinical_notes: "Prototype review",
  last_review_signature: "sig-1",
  last_review_run_id: "run-1",
  last_reviewed_at: "2026-08-06T09:10:00Z",
  created_at: "2026-08-06T09:05:00Z",
  finalised_at: null,
  items: [],
};

const missingEvidenceAlert: ClinicalAlert = {
  id: 100,
  prescription_id: 44,
  prescription_item_id: 3,
  alert_type: "MISSING_EVIDENCE",
  severity: "HIGH",
  title: "Renal evidence missing before NSAID review",
  technical_reason: "Recent renal value and dose confirmation are required.",
  clinician_explanation: "The prototype cannot complete review without current renal evidence.",
  recommendation: "REQUEST_INFORMATION",
  confidence: 0.91,
  decision: null,
  review_run_id: "run-1",
  is_blocking: true,
  evidence_source: [],
  status: "OPEN",
  created_at: "2026-08-06T09:12:00Z",
};

test("patientClinicalWarnings highlights renal, warfarin, and stale lab context", () => {
  const warnings = patientClinicalWarnings(demoPatient);
  assert.ok(warnings.some((warning) => warning.includes("kidney")));
  assert.ok(warnings.some((warning) => warning.includes("warfarin")));
  assert.ok(warnings.some((warning) => warning.includes("renal confirmation")));
});

test("alertMissingEvidence extracts actionable clinician fields", () => {
  assert.deepEqual(alertMissingEvidence(missingEvidenceAlert), ["Recent renal confirmation", "Dose"]);
});

test("finalisation helpers block unresolved blocking alerts and allow overridden ones", () => {
  assert.equal(canFinalisePrescription(demoPrescription, [missingEvidenceAlert]), false);
  assert.deepEqual(finalisationBlockers(demoPrescription, [missingEvidenceAlert]), [
    "Provide missing evidence and repeat the review.",
    "Resolve or override every high-severity blocking alert.",
  ]);

  const overridden = { ...missingEvidenceAlert, status: "OVERRIDDEN" as const };
  assert.equal(canFinalisePrescription(demoPrescription, [overridden]), true);
});

test("finalisation helpers do not treat pharmacy-held prescriptions as doctor-ready", () => {
  const held = { ...demoPrescription, status: "PHARMACY_HELD" as const };
  assert.equal(canFinalisePrescription(held, []), false);
  assert.deepEqual(finalisationBlockers(held, []), [
    "Doctor finalisation is complete; current downstream state is Pharmacy held.",
  ]);
  assert.equal(prescriptionWorkflowLabel("FINALISED"), "Doctor finalised");
  assert.equal(prescriptionWorkflowLabel("PHARMACY_REVIEW"), "Pending pharmacy verification");
});

test("buildReviewProgress follows the backend agent sequence order", () => {
  const progress = buildReviewProgress({
    run_id: "run-2",
    correlation_id: "corr-2",
    prescription_id: 44,
    review_signature: "sig-2",
    prototype_label: "Simulated prototype",
    requires_clinician_review: true,
    finalisation_blocked: true,
    alerts: [missingEvidenceAlert],
    explanation: "Prototype explanation",
    evidence_summary: {},
    missing_evidence: ["renal"],
    agent_sequence: ["context_agent", "safety_agent", "explainability_agent"],
  });

  assert.deepEqual(
    progress.map((step) => step.key),
    ["context_agent", "safety_agent", "explainability_agent"]
  );
});

test("pharmacyReviewTone distinguishes active, blocked, and completed pharmacy states", () => {
  assert.equal(pharmacyReviewTone("ACTIVE"), "blue");
  assert.equal(pharmacyReviewTone("HELD"), "amber");
  assert.equal(pharmacyReviewTone("READY_TO_DISPENSE"), "mint");
  assert.equal(pharmacyReviewTone("FAILED"), "rose");
});

test("deriveActorKind classifies real backend event_type values honestly", () => {
  assert.equal(deriveActorKind("PRESCRIPTION_CREATED"), "doctor");
  assert.equal(deriveActorKind("DOCTOR_OVERRIDE"), "doctor");
  assert.equal(deriveActorKind("PHARMACY_REVIEW"), "pharmacist");
  assert.equal(deriveActorKind("PHARMACIST_INTERVENTION_RECORDED"), "pharmacist");
  assert.equal(deriveActorKind("NEAR_MISS"), "pharmacist");
  assert.equal(deriveActorKind("FINAL_SAFETY_ASSESSMENT_COMPLETED"), "agent");
  assert.equal(deriveActorKind("LOCAL_LEARNING_EVIDENCE"), "agent");
  assert.equal(deriveActorKind("ALERT_DELIVERED"), "system");
  assert.equal(deriveActorKind("SOME_FUTURE_EVENT_TYPE"), "system");
});

test("matchesPharmacyQueueFilter mirrors the backend queue.categories predicates exactly", () => {
  const created = { review_status: "CREATED" as const, priority: "ROUTINE" };
  const criticalActive = { review_status: "ACTIVE" as const, priority: "CRITICAL" };
  const ready = { review_status: "READY_TO_DISPENSE" as const, priority: "ROUTINE" };
  const held = { review_status: "HELD" as const, priority: "HIGH" };

  assert.equal(matchesPharmacyQueueFilter(created, "PENDING_REVIEW"), true);
  assert.equal(matchesPharmacyQueueFilter(criticalActive, "PENDING_REVIEW"), false);
  assert.equal(matchesPharmacyQueueFilter(criticalActive, "HIGH_RISK"), true);
  assert.equal(matchesPharmacyQueueFilter(ready, "READY_TO_DISPENSE"), true);
  assert.equal(matchesPharmacyQueueFilter(held, "HELD"), true);
  assert.equal(matchesPharmacyQueueFilter(held, "READY_TO_DISPENSE"), false);
  assert.equal(matchesPharmacyQueueFilter(held, "ALL"), true);
});
