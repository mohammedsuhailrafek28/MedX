import test from "node:test";
import assert from "node:assert/strict";
import {
  clinicalPattern,
  destinationForUser,
  formatRole,
  identityLabel,
  isStage8Stage,
  motionClass,
  resetStage8Target,
  retryLabel,
  selectPrototypeUser,
  STAGE8_PRIVACY_BOUNDARY,
  STAGE8_SENTINEL_REPLAY_LABEL,
  STAGE8_SIGNAL_LABELS,
  STAGE8_STAGE_ORDER,
  transitionCopy,
  validatePrototypeSession,
  type PrototypeAccessSession,
} from "@/lib/stage8-demo";
import type { LocalLearningEvidence, PrototypeAccessResponse } from "@/lib/clinical-api";
import type { EvidenceLineage } from "@/lib/federation-api";

const access: PrototypeAccessResponse = {
  prototype_label: "Prototype role access - production authentication is not implemented.",
  role_headers: {
    DOCTOR: "X-Doctor-Id",
    PHARMACIST: "X-Pharmacist-Id",
    FEDERATION_ADMIN: "X-Federation-Admin-Id",
    HOSPITAL_ADMIN: "X-Hospital-Operator-Id",
  },
  hospitals: [
    {
      id: 11,
      name: "Hospital A",
      code: "MEDX-CHN-001",
      region: "Chennai",
      users: [
        {
          id: 101,
          name: "Dr. Anika Rao",
          email: "anika.rao@medx-demo.local",
          role: "DOCTOR",
        },
        {
          id: 102,
          name: "Priya Menon",
          email: "priya.menon@medx-demo.local",
          role: "PHARMACIST",
        },
        {
          id: 103,
          name: "Nila Iyer",
          email: "nila.iyer@medx-demo.local",
          role: "FEDERATION_ADMIN",
        },
      ],
    },
    {
      id: 33,
      name: "Hospital B",
      code: "MEDX-ALG-003",
      region: "Bengaluru",
      users: [
        {
          id: 301,
          name: "Dr. Rahul Verma",
          email: "rahul.verma@medx-demo.local",
          role: "DOCTOR",
        },
        {
          id: 302,
          name: "Kavya Pillai",
          email: "kavya.pillai@medx-demo.local",
          role: "PHARMACIST",
        },
      ],
    },
  ],
};

test("Stage 8 selector resolves hospital and role without hardcoded numeric IDs", () => {
  const anika = selectPrototypeUser(access, "MEDX-CHN-001", "DOCTOR", "anika.rao@medx-demo.local");
  const priya = selectPrototypeUser(access, "MEDX-CHN-001", "PHARMACIST");
  const rahul = selectPrototypeUser(access, "MEDX-ALG-003", "DOCTOR", "rahul.verma@medx-demo.local");

  assert.equal(anika?.id, 101);
  assert.equal(priya?.name, "Priya Menon");
  assert.equal(rahul?.email, "rahul.verma@medx-demo.local");
  assert.equal(selectPrototypeUser(access, "MEDX-REN-002", "DOCTOR"), null);
});

test("Stage 8 identity label keeps user, role, and hospital visible", () => {
  const user = selectPrototypeUser(access, "MEDX-ALG-003", "DOCTOR");
  assert.equal(identityLabel(user, "MEDX-ALG-003"), "Dr. Rahul Verma | DOCTOR | MEDX-ALG-003");
  assert.equal(formatRole("FEDERATION_ADMIN"), "Federation Operator");
  assert.equal(identityLabel(null), "Prototype role not selected");
});

test("Stage 8 prototype access session validates hospital user and destination", () => {
  const session: PrototypeAccessSession = {
    hospitalId: 11,
    hospitalCode: "MEDX-CHN-001",
    hospitalName: "Hospital A",
    userId: 101,
    userName: "Dr. Anika Rao",
    userEmail: "anika.rao@medx-demo.local",
    role: "DOCTOR",
    destination: "doctor-guided",
  };

  const valid = validatePrototypeSession(access, session);
  assert.equal(valid.valid, true);
  assert.equal(identityLabel(session), "MEDX-CHN-001 | Dr. Anika Rao | Doctor");
  assert.equal(destinationForUser(valid.valid ? valid.user : access.hospitals[0].users[0]), "doctor-guided");

  assert.equal(
    validatePrototypeSession(access, { ...session, hospitalId: 33, hospitalCode: "MEDX-ALG-003" }).reason,
    "user_not_in_hospital"
  );
  assert.equal(validatePrototypeSession(access, { ...session, destination: "pharmacist-workspace" }).reason, "destination_mismatch");
});

test("Stage 8 role destinations are explicit and do not infer identity from backend state", () => {
  const priya = selectPrototypeUser(access, "MEDX-CHN-001", "PHARMACIST", "priya.menon@medx-demo.local");
  const rahul = selectPrototypeUser(access, "MEDX-ALG-003", "DOCTOR", "rahul.verma@medx-demo.local");
  const operator = selectPrototypeUser(access, "MEDX-CHN-001", "FEDERATION_ADMIN");

  assert.equal(priya && destinationForUser(priya), "pharmacist-workspace");
  assert.equal(rahul && destinationForUser(rahul), "hospital-b-guided");
  assert.equal(operator && destinationForUser(operator), "learning-network");
  assert.equal(isStage8Stage("access"), true);
  assert.equal(isStage8Stage("handoff-pharmacy"), false);
});

test("Stage 8 pattern formatting excludes patient identifiers and renders lineage state", () => {
  const evidence = {
    risk_features: ["ckd", "anticoagulant", "nsaid"],
  } as LocalLearningEvidence;
  const lineage = {
    structured_pattern: { risk_features: ["elderly", "reduced_egfr", "warfarin"] },
  } as unknown as EvidenceLineage;

  assert.equal(clinicalPattern(evidence), "ckd + anticoagulant + nsaid");
  assert.equal(clinicalPattern(lineage), "elderly + reduced_egfr + warfarin");
  assert.equal(clinicalPattern(null), "CKD + anticoagulant + NSAID");
});

test("Stage 8 journey order and visible transitions cover the locked product loop", () => {
  assert.deepEqual(STAGE8_STAGE_ORDER, [
    "access",
    "hospital-a-doctor",
    "pharmacy",
    "local-evidence",
    "federation",
    "hospital-b",
    "sentinel",
  ]);
  assert.match(transitionCopy("pharmacy"), /pharmacist hold applied/);
  assert.match(transitionCopy("federation"), /model version created/);
  assert.match(transitionCopy("hospital-b"), /federated signal displayed/);
});

test("Stage 8 labels keep deterministic, federated, counterfactual, and Sentinel claims separate", () => {
  assert.equal(STAGE8_SIGNAL_LABELS.deterministic, "Deterministic safety finding");
  assert.equal(STAGE8_SIGNAL_LABELS.federated, "Prototype federated risk signal");
  assert.equal(STAGE8_SIGNAL_LABELS.counterfactual, "Candidate alternative for clinician review");
  assert.equal(STAGE8_SENTINEL_REPLAY_LABEL, "Verified poisoning-scenario replay");
  assert.match(STAGE8_PRIVACY_BOUNDARY, /Only the resulting model update can leave/);
});

test("Stage 8 retry, reset, and reduced-motion helpers are deterministic", () => {
  assert.equal(resetStage8Target(), "access");
  assert.equal(retryLabel("Flower run failed"), "Retry current step");
  assert.equal(retryLabel(null), "Continue");
  assert.equal(motionClass(true), "motion-reduce:transition-none");
  assert.equal(motionClass(false), "transition-all");
});
