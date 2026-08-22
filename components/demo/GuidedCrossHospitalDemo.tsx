"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ClinicalSummaryCard } from "@/components/clinical/ClinicalSummaryCard";
import { ProductTopBar, type WorkflowStep } from "@/components/clinical/ProductTopBar";
import { Tag } from "@/components/clinical/Tag";
import { TechnicalProofDisclosure } from "@/components/clinical/TechnicalProofDisclosure";
import {
  createClinicalApi,
  type AgentEvent,
  type AgentRunDetail,
  type AgentRunSummary,
  type ClinicalAlert,
  type CounterfactualMedication,
  type LocalLearningEvidence,
  type NearMiss,
  type PatientDetail,
  type PharmacistIntervention,
  type PharmacyQueueItem,
  type PharmacyReviewDetail,
  type Prescription,
  type PrototypeAccessHospital,
  type PrototypeAccessResponse,
  type PrototypeAccessUser,
} from "@/lib/clinical-api";
import {
  aggregationOutcomeLabel,
  comparisonFromProof,
  createFederationApi,
  falseNegativeReduction,
  metricNumber,
  resolveFederationAdmin,
  type EvidenceLineage,
  type FederationAdmin,
  type FederationExperimentDetail,
  type FederationInferenceResponse,
  type FederationModelVersion,
  type SentinelCompareResponse,
  type SentinelComparisonProof,
  type SentinelReplayResponse,
} from "@/lib/federation-api";
import {
  clinicalPattern,
  destinationForUser,
  formatRole,
  identityLabel,
  selectPrototypeUser,
  STAGE8_PRIVACY_BOUNDARY,
  validatePrototypeSession,
  type PrototypeAccessSession,
} from "@/lib/stage8-demo";

const SESSION_KEY = "medx.stage8.prototypeAccessSession.v1";
const PROGRESS_KEY = "medx.stage8.guidedProgress.v2";
const GUIDED_NOTES = "Product review: Meera ibuprofen safety workflow";
const GUIDED_HOSPITAL_B_NOTES = "Product review: Hospital B ibuprofen pattern prescription";
const DEMO_OVERRIDE_REASON =
  "Clinical prototype review: Dr. Anika Rao is intentionally overriding to document pharmacist safety-net escalation for CKD, warfarin, and ibuprofen risk.";

type Stage =
  | "access"
  | "workspace-destination"
  | "hospital-a-doctor"
  | "doctor-review"
  | "doctor-override"
  | "handoff-pharmacy"
  | "pharmacy"
  | "handoff-operator"
  | "local-evidence"
  | "federation"
  | "handoff-hospital-b"
  | "hospital-b"
  | "hospital-b-results"
  | "hospital-b-counterfactual"
  | "hospital-b-rereview"
  | "sentinel"
  | "journey-complete";

type DemoState = {
  access: PrototypeAccessResponse | null;
  session: PrototypeAccessSession | null;
  hospitalADoctor: PrototypeAccessUser | null;
  hospitalAPharmacist: PrototypeAccessUser | null;
  hospitalBDoctor: PrototypeAccessUser | null;
  federationAdmin: FederationAdmin | null;
  meera: PatientDetail | null;
  meeraPrescription: Prescription | null;
  review: AgentRunSummary | null;
  runTrace: AgentRunDetail | null;
  meeraAlerts: ClinicalAlert[];
  meeraCounterfactuals: CounterfactualMedication[];
  overrideReason: string;
  overrideSubmittedAt: string | null;
  finalisedPrescription: Prescription | null;
  pharmacyQueueItem: PharmacyQueueItem | null;
  meeraReview: PharmacyReviewDetail | null;
  heldReview: PharmacyReviewDetail | null;
  intervention: PharmacistIntervention | null;
  nearMiss: NearMiss | null;
  localEvidence: LocalLearningEvidence[];
  lineage: EvidenceLineage[];
  federationRun: FederationExperimentDetail | null;
  modelVersion: FederationModelVersion | null;
  asha: PatientDetail | null;
  ashaPrescription: Prescription | null;
  ashaReview: AgentRunSummary | null;
  ashaTrace: AgentRunDetail | null;
  inference: FederationInferenceResponse | null;
  ashaCounterfactuals: CounterfactualMedication[];
  ashaCleanReview: AgentRunSummary | null;
  ashaCleanTrace: AgentRunDetail | null;
  sentinelProof: SentinelComparisonProof | null;
  sentinelReplay: SentinelReplayResponse | null;
  sentinelComparison: SentinelCompareResponse | null;
};

const initialState: DemoState = {
  access: null,
  session: null,
  hospitalADoctor: null,
  hospitalAPharmacist: null,
  hospitalBDoctor: null,
  federationAdmin: null,
  meera: null,
  meeraPrescription: null,
  review: null,
  runTrace: null,
  meeraAlerts: [],
  meeraCounterfactuals: [],
  overrideReason: DEMO_OVERRIDE_REASON,
  overrideSubmittedAt: null,
  finalisedPrescription: null,
  pharmacyQueueItem: null,
  meeraReview: null,
  heldReview: null,
  intervention: null,
  nearMiss: null,
  localEvidence: [],
  lineage: [],
  federationRun: null,
  modelVersion: null,
  asha: null,
  ashaPrescription: null,
  ashaReview: null,
  ashaTrace: null,
  inference: null,
  ashaCounterfactuals: [],
  ashaCleanReview: null,
  ashaCleanTrace: null,
  sentinelProof: null,
  sentinelReplay: null,
  sentinelComparison: null,
};

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: "access", label: "Access" },
  { id: "hospital-a-doctor", label: "Prescription review" },
  { id: "doctor-review", label: "Safety findings" },
  { id: "doctor-override", label: "Doctor decision" },
  { id: "pharmacy", label: "Pharmacy review" },
  { id: "local-evidence", label: "Local evidence" },
  { id: "federation", label: "Private collaboration" },
  { id: "hospital-b", label: "Receiving hospital" },
  { id: "sentinel", label: "Sentinel proof" },
  { id: "journey-complete", label: "Complete" },
];

const REQUIRED_REVIEW_AGENTS = ["context_agent", "initial_safety_agent", "learning_agent", "final_safety_agent", "explainability_agent"];

function json(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function shortHash(value: unknown) {
  const text = typeof value === "string" ? value : "";
  return text.length > 14 ? `${text.slice(0, 10)}...${text.slice(-4)}` : text || "pending";
}

function readStoredSession(access: PrototypeAccessResponse): PrototypeAccessSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PrototypeAccessSession;
    if (validatePrototypeSession(access, parsed).valid) return parsed;
  } catch {
    // Invalid sessions are cleared below.
  }
  window.sessionStorage.removeItem(SESSION_KEY);
  return null;
}

function writeStoredSession(session: PrototypeAccessSession) {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function clearStoredSession() {
  window.sessionStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(PROGRESS_KEY);
}

function roleDestinationLabel(user: PrototypeAccessUser) {
  const destination = destinationForUser(user);
  if (destination === "doctor-guided") return "Hospital A medication review";
  if (destination === "hospital-b-guided") return "Hospital B receiving review";
  if (destination === "pharmacist-workspace") return "Pharmacist queue workspace";
  return "Hospital learning and federation workspace";
}

function stageIndex(stage: Stage) {
  if (stage === "handoff-pharmacy") return 3;
  if (stage === "handoff-operator") return 5;
  if (stage === "handoff-hospital-b" || stage === "hospital-b-results" || stage === "hospital-b-counterfactual" || stage === "hospital-b-rereview") return 7;
  const index = STAGES.findIndex((entry) => entry.id === stage);
  return index < 0 ? 0 : index;
}

function agentPurpose(agentName: string) {
  return {
    agent_orchestrator: "Coordinates the deterministic review contract.",
    initial_safety_agent: "Checks the proposed medication against local safety rules.",
    context_agent: "Reads patient context, renal evidence, age, active medications, and missing evidence.",
    learning_agent: "Adds simulated prototype federated evidence and limitations.",
    final_safety_agent: "Owns the final blocking safety decision.",
    explainability_agent: "Turns the findings into clinician-readable reasoning.",
  }[agentName] ?? "Persists a workflow event in the verified trace.";
}

function friendlyAgentName(agentName: string) {
  return {
    agent_orchestrator: "Orchestrator",
    initial_safety_agent: "Safety Agent",
    context_agent: "Context Agent",
    learning_agent: "Learning Agent",
    final_safety_agent: "Final Safety Agent",
    explainability_agent: "Explainability Agent",
  }[agentName] ?? agentName;
}

function blockingAlerts(alerts: ClinicalAlert[]) {
  return alerts.filter((alert) => alert.is_blocking && alert.status !== "OVERRIDDEN" && alert.status !== "RESOLVED");
}

function guidedPrescriptionStatus(prescription: Prescription | null, review?: PharmacyReviewDetail | null) {
  const pharmacyStatus = review?.review.status;
  if (pharmacyStatus === "HELD") return "Pharmacy held";
  if (pharmacyStatus === "MODIFICATION_REQUESTED") return "Modification requested";
  if (pharmacyStatus === "READY_TO_DISPENSE") return "Ready to dispense";
  if (pharmacyStatus === "DISPENSED") return "Dispensed";
  if (prescription?.status === "PHARMACY_REVIEW" || pharmacyStatus === "CREATED" || pharmacyStatus === "ACTIVE") return "Pending pharmacy verification";
  if (prescription?.status === "FINALISED") return "Doctor finalised";
  return prescription?.status?.replaceAll("_", " ") ?? "Draft";
}

function firstCounterfactual(candidates: CounterfactualMedication[]) {
  return candidates.find((candidate) => candidate.candidate_alternative.toLowerCase() === "paracetamol") ?? candidates[0] ?? null;
}

function stageTitle(stage: Stage) {
  if (stage === "access") return "Prototype access";
  if (stage === "workspace-destination") return "Workspace destination";
  if (stage === "hospital-a-doctor") return "Medication safety review";
  if (stage === "doctor-review") return "Agent findings";
  if (stage === "doctor-override") return "Doctor decision";
  if (stage === "handoff-pharmacy") return "Pharmacy handoff";
  if (stage === "pharmacy") return "Pharmacy verification";
  if (stage === "handoff-operator") return "Learning evidence handoff";
  if (stage === "local-evidence") return "Local learning evidence";
  if (stage === "federation") return "Private collaboration";
  if (stage === "handoff-hospital-b") return "Receiving hospital handoff";
  if (stage === "hospital-b") return "Receiving hospital review";
  if (stage === "hospital-b-results") return "Receiving hospital findings";
  if (stage === "hospital-b-counterfactual") return "Safer candidate";
  if (stage === "hospital-b-rereview") return "Re-review result";
  if (stage === "sentinel") return "Sentinel protection proof";
  return "Journey complete";
}

function workflowSteps(currentStage: Stage, maxCompletedIndex: number): WorkflowStep[] {
  const currentIndex = stageIndex(currentStage);
  return STAGES.map((entry, index) => ({
    label: entry.label,
    status: index < maxCompletedIndex ? "done" : index === currentIndex ? "current" : "upcoming",
  }));
}

export function GuidedCrossHospitalDemo() {
  const clinicalApi = useMemo(() => createClinicalApi(), []);
  const federationApi = useMemo(() => createFederationApi(), []);
  const [state, setState] = useState<DemoState>(initialState);
  const [stage, setStage] = useState<Stage>("access");
  const [maxCompletedIndex, setMaxCompletedIndex] = useState(0);
  const [selectedHospitalCode, setSelectedHospitalCode] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [loadingAccess, setLoadingAccess] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("Prototype access required.");
  const [reviewMode, setReviewMode] = useState<"idle" | "live" | "playback">("idle");
  const [reviewStepCount, setReviewStepCount] = useState(0);
  const stageRegionRef = useRef<HTMLElement | null>(null);
  const overrideSingleFlightRef = useRef(false);

  function goToStage(nextStage: Stage, message?: string) {
    setStage(nextStage);
    if (message) setAnnouncement(message);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("stage", nextStage);
      window.history.replaceState({ medxStage: nextStage }, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }

  function update(patch: Partial<DemoState>) {
    setState((current) => ({ ...current, ...patch }));
  }

  function completeThrough(target: Stage) {
    const next = Math.max(maxCompletedIndex, stageIndex(target) + 1);
    setMaxCompletedIndex(next);
    if (typeof window !== "undefined") window.sessionStorage.setItem(PROGRESS_KEY, String(next));
  }

  async function run<T>(label: string, action: () => Promise<T>) {
    setBusyLabel(label);
    setError(null);
    try {
      return await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `${label} failed`);
      return null;
    } finally {
      setBusyLabel(null);
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.requestAnimationFrame(() => {
      stageRegionRef.current?.scrollIntoView({
        block: "start",
        behavior: reduceMotion ? "auto" : "smooth",
      });
      stageRegionRef.current?.focus({ preventScroll: true });
    });
  }, [stage]);

  async function loadAccess() {
    setLoadingAccess(true);
    setError(null);
    try {
      const [access, federationContext, sentinelContext] = await Promise.all([
        clinicalApi.prototypeAccess(),
        federationApi.getFederationContext(),
        federationApi.getSentinelContext(),
      ]);
      const storedSession = readStoredSession(access);
      const storedProgress = typeof window !== "undefined" ? Number.parseInt(window.sessionStorage.getItem(PROGRESS_KEY) ?? "0", 10) : 0;
      const hospitalADoctor = selectPrototypeUser(access, "MEDX-CHN-001", "DOCTOR", "anika.rao@medx-demo.local");
      const hospitalAPharmacist = selectPrototypeUser(access, "MEDX-CHN-001", "PHARMACIST", "priya.menon@medx-demo.local");
      const hospitalBDoctor = selectPrototypeUser(access, "MEDX-ALG-003", "DOCTOR", "rahul.verma@medx-demo.local");
      const federationAdmin = resolveFederationAdmin(federationContext) ?? resolveFederationAdmin(sentinelContext);
      const requestedStage = new URL(window.location.href).searchParams.get("stage");
      const canRestoreSentinel = requestedStage === "sentinel" && storedSession && federationAdmin;
      const restoredSentinel = canRestoreSentinel
        ? await federationApi.listSentinelProofs(federationAdmin.id).then(async (proofs) => {
            const proof = proofs.find((entry) => entry.scenario === "poisoning") ?? proofs[0] ?? null;
            if (!proof) return null;
            const replay = await federationApi.replaySentinelProof(federationAdmin.id, proof.id);
            return { proof, replay, comparison: comparisonFromProof(proof) };
          })
        : null;
      update({
        access,
        session: storedSession,
        hospitalADoctor,
        hospitalAPharmacist,
        hospitalBDoctor,
        federationAdmin,
        sentinelProof: restoredSentinel?.proof ?? null,
        sentinelReplay: restoredSentinel?.replay ?? null,
        sentinelComparison: restoredSentinel?.comparison ?? null,
      });
      if (storedSession) {
        setSelectedHospitalCode(storedSession.hospitalCode);
        setSelectedUserId(storedSession.userId);
        const restoredStage = restoredSentinel ? "sentinel" : storedSession.destination === "doctor-guided" ? "hospital-a-doctor" : storedSession.destination === "hospital-b-guided" ? "hospital-b" : "workspace-destination";
        goToStage(restoredStage, restoredStage === "hospital-a-doctor" || restoredStage === "hospital-b" ? "Restoring saved session and hydrating clinical context." : undefined);
        setMaxCompletedIndex(Number.isFinite(storedProgress) ? Math.max(restoredSentinel ? stageIndex("sentinel") + 1 : 1, storedProgress) : restoredSentinel ? stageIndex("sentinel") + 1 : 1);
        if (restoredStage === "hospital-a-doctor") {
          await loadDoctorCase(storedSession.userId);
        } else if (restoredStage === "hospital-b") {
          await loadHospitalBContext(storedSession.userId);
        } else {
          setAnnouncement(`Restored ${identityLabel(storedSession)} from this tab session.`);
        }
      } else {
        goToStage("access");
        setMaxCompletedIndex(0);
      }
    } catch (caught) {
      clearStoredSession();
      setError(caught instanceof Error ? caught.message : "Prototype access failed to load.");
      setState(initialState);
      goToStage("access");
    } finally {
      setLoadingAccess(false);
    }
  }

  useEffect(() => {
    void loadAccess();
    // Access bootstrap is intentionally explicit after entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (reviewMode !== "playback" || !state.runTrace) return;
    const visibleCount = state.runTrace.events.filter((event) => event.agent_name !== "agent_orchestrator").length;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReviewStepCount(visibleCount);
      return;
    }
    setReviewStepCount(0);
    let nextCount = 0;
    const timer = window.setInterval(() => {
      nextCount += 1;
      setReviewStepCount(nextCount);
      if (nextCount >= visibleCount) window.clearInterval(timer);
    }, 420);
    return () => window.clearInterval(timer);
  }, [reviewMode, state.runTrace]);

  const selectedHospital = state.access?.hospitals.find((hospital) => hospital.code === selectedHospitalCode) ?? null;
  const selectedUser = selectedHospital?.users.find((user) => user.id === selectedUserId) ?? null;
  const selectedDestination = selectedUser ? destinationForUser(selectedUser) : null;
  const activeSession = state.session;

  function selectHospital(hospital: PrototypeAccessHospital) {
    setSelectedHospitalCode(hospital.code);
    setSelectedUserId(null);
    setError(null);
    setAnnouncement(`${hospital.code} selected. Choose a staff member.`);
  }

  function selectStaff(user: PrototypeAccessUser) {
    if (!selectedHospital?.users.some((entry) => entry.id === user.id)) {
      setError("That staff member does not belong to the selected hospital.");
      return;
    }
    setSelectedUserId(user.id);
    setAnnouncement(`${user.name} selected as ${formatRole(user.role)}.`);
  }

  function continueFromAccess() {
    if (!selectedHospital || !selectedUser || !selectedDestination) return;
    const session: PrototypeAccessSession = {
      hospitalId: selectedHospital.id,
      hospitalCode: selectedHospital.code,
      hospitalName: selectedHospital.name,
      userId: selectedUser.id,
      userName: selectedUser.name,
      userEmail: selectedUser.email,
      role: selectedUser.role,
      destination: selectedDestination,
    };
    writeStoredSession(session);
    update({ session });
    setMaxCompletedIndex(1);
    setAnnouncement(`Entered ${identityLabel(session)}.`);
    if (selectedDestination === "doctor-guided") void loadDoctorCase(session.userId);
    else if (selectedDestination === "hospital-b-guided") {
      goToStage("hospital-b", "Hospital B guided context is loading.");
      void loadHospitalBContext(session.userId);
    } else goToStage("workspace-destination");
  }

  function switchIdentity() {
    clearStoredSession();
    goToStage("access");
    setMaxCompletedIndex(0);
    setSelectedHospitalCode(null);
    setSelectedUserId(null);
    update({ session: null });
    setAnnouncement("Prototype access session cleared. Backend records were not deleted.");
  }

  async function loadDoctorCase(doctorId = state.hospitalADoctor?.id ?? activeSession?.userId) {
    if (!doctorId) return;
    await run("Loading canonical guided prescription", async () => {
      const patients = await clinicalApi.listPatients(doctorId);
      const meeraSummary = patients.find((patient) => patient.name === "Meera Krishnan");
      if (!meeraSummary) throw new Error("Meera Krishnan seed record not found");
      const meera = await clinicalApi.getPatient(doctorId, meeraSummary.id);
      const medications = await clinicalApi.listMedications(doctorId);
      const ibuprofen = medications.find((medication) => medication.generic_name.toLowerCase() === "ibuprofen");
      if (!ibuprofen) throw new Error("Ibuprofen medication seed not found");
      const reviewable = meera.existing_prescriptions.find(
        (entry) =>
          entry.clinical_notes === GUIDED_NOTES &&
          !["FINALISED", "PHARMACY_REVIEW", "PHARMACY_HELD", "MODIFICATION_REQUESTED", "READY_TO_DISPENSE", "DISPENSED"].includes(entry.status)
      );
      let prescription: Prescription;
      if (reviewable) {
        prescription = await clinicalApi.getPrescription(doctorId, reviewable.id);
      } else {
        prescription = await clinicalApi.createPrescription(doctorId, { patient_id: meera.id, clinical_notes: GUIDED_NOTES });
        await clinicalApi.addPrescriptionItem(doctorId, prescription.id, {
          medication_id: ibuprofen.id,
          dose: "400",
          unit: "mg",
          frequency: "Every 8 hours",
          duration: "5 days",
          route: "Oral",
          instructions: "Product review ibuprofen order for deterministic safety assessment.",
        });
        prescription = await clinicalApi.getPrescription(doctorId, prescription.id);
      }
      update({
        meera,
        meeraPrescription: prescription,
        review: null,
        runTrace: null,
        meeraAlerts: [],
        meeraCounterfactuals: [],
        overrideSubmittedAt: null,
        finalisedPrescription: null,
        pharmacyQueueItem: null,
        meeraReview: null,
        heldReview: null,
        intervention: null,
        nearMiss: null,
        localEvidence: [],
      });
      setReviewMode("idle");
      goToStage("hospital-a-doctor", "Hospital A doctor stage ready.");
    });
  }

  async function runDoctorReview() {
    const doctorId = activeSession?.userId ?? state.hospitalADoctor?.id;
    const prescriptionId = state.meeraPrescription?.id;
    if (!doctorId || !prescriptionId) return;
    setReviewMode("live");
    setReviewStepCount(0);
    await run("Live MedX review is running", async () => {
      const review = await clinicalApi.reviewPrescription(doctorId, prescriptionId, true);
      const trace = await clinicalApi.getAgentRun(doctorId, review.run_id);
      if (trace.prescription_id !== prescriptionId) throw new Error("Review trace does not belong to the current guided prescription");
      const present = new Set(trace.events.map((event) => event.agent_name));
      const missing = REQUIRED_REVIEW_AGENTS.filter((agent) => !present.has(agent));
      if (missing.length > 0) throw new Error(`Complete trace unavailable: missing ${missing.join(", ")}`);
      const [prescription, alerts, counterfactuals] = await Promise.all([
        clinicalApi.getPrescription(doctorId, prescriptionId),
        clinicalApi.listAlerts(doctorId, prescriptionId),
        clinicalApi.prescriptionCounterfactuals(doctorId, prescriptionId),
      ]);
      update({ review, runTrace: trace, meeraPrescription: prescription, meeraAlerts: alerts, meeraCounterfactuals: counterfactuals });
      setReviewMode("playback");
      completeThrough("doctor-review");
      goToStage("doctor-review", "Agent review proof is ready.");
    });
  }

  async function submitOverrideAndQueue() {
    const doctorId = activeSession?.userId ?? state.hospitalADoctor?.id;
    const prescriptionId = state.meeraPrescription?.id;
    const pharmacistId = state.hospitalAPharmacist?.id;
    if (!doctorId || !prescriptionId || !pharmacistId) return;
    if (overrideSingleFlightRef.current) return;
    if (state.overrideSubmittedAt && state.pharmacyQueueItem) {
      goToStage("handoff-pharmacy", "Doctor override is already queued for pharmacy.");
      return;
    }
    const reason = state.overrideReason.trim();
    if (reason.length < 25) {
      setError("A meaningful override reason is required before pharmacy handoff.");
      return;
    }
    overrideSingleFlightRef.current = true;
    try {
      await run("Submitting doctor override", async () => {
        for (const alert of blockingAlerts(state.meeraAlerts)) {
          await clinicalApi.overrideAlert(doctorId, alert.id, {
            decision: "CONTINUE_WITH_OVERRIDE",
            reason_code: "stage8_2_guided_override",
            reason_text: reason,
          });
        }
        const finalised = await clinicalApi.finalisePrescription(doctorId, prescriptionId, "Product review override queued for pharmacy safety-net review.");
        const queue = await clinicalApi.getPharmacyQueue(pharmacistId);
        const queueItem = queue.queue.find((item) => item.prescription_id === prescriptionId);
        if (!queueItem) throw new Error("Pharmacy queue item was not created for the guided prescription");
        const review = await clinicalApi.getPharmacyReview(pharmacistId, queueItem.review_id);
        const alerts = await clinicalApi.listAlerts(doctorId, prescriptionId);
        update({
          finalisedPrescription: finalised,
          pharmacyQueueItem: queueItem,
          meeraReview: review,
          meeraAlerts: alerts,
          overrideSubmittedAt: new Date().toISOString(),
        });
        completeThrough("doctor-override");
        goToStage("doctor-override", "Doctor override was recorded and queued for pharmacy.");
      });
    } finally {
      overrideSingleFlightRef.current = false;
    }
  }

  function continueAsPriya() {
    const hospital = state.access?.hospitals.find((entry) => entry.code === "MEDX-CHN-001");
    const priya = state.hospitalAPharmacist;
    if (!hospital || !priya) return;
    const session: PrototypeAccessSession = {
      hospitalId: hospital.id,
      hospitalCode: hospital.code,
      hospitalName: hospital.name,
      userId: priya.id,
      userName: priya.name,
      userEmail: priya.email,
      role: priya.role,
      destination: "pharmacist-workspace",
    };
    writeStoredSession(session);
    update({ session });
    goToStage("pharmacy", "Priya Menon pharmacy stage ready.");
  }

  async function holdAndRecordNearMiss() {
    const pharmacistId = activeSession?.userId;
    const reviewId = state.pharmacyQueueItem?.review_id ?? state.meeraReview?.review.id;
    const prescription = state.meeraReview?.prescription ?? state.meeraPrescription;
    const alertId = state.meeraAlerts[0]?.id ?? null;
    if (!pharmacistId || !reviewId || !prescription) return;
    await run("Holding prescription and recording near miss", async () => {
      const held = await clinicalApi.holdPharmacyReview(pharmacistId, reviewId, {
        reason: "Pharmacist held ibuprofen after doctor override because CKD plus warfarin remains high risk.",
        notes: "Product review near miss: held before dispensing and converted to hospital-local evidence.",
        alert_id: alertId,
      });
      const intervention = await clinicalApi.createPharmacistIntervention(pharmacistId, reviewId, {
        pharmacist_review_id: reviewId,
        prescription_id: prescription.id,
        alert_id: alertId,
        intervention_type: "RENAL_ADJUSTMENT",
        severity: "HIGH",
        reason_code: "ckd_warfarin_ibuprofen_hold",
        description: "Held overridden ibuprofen order for CKD patient taking warfarin.",
        recommended_change: "Request clinician reassessment and consider safer alternative.",
        doctor_contacted: true,
        accepted_by_doctor: null,
      });
      const nearMiss = await clinicalApi.createNearMiss(pharmacistId, reviewId, {
        hospital_id: prescription.hospital_id,
        patient_id: prescription.patient_id,
        prescription_id: prescription.id,
        pharmacist_review_id: reviewId,
        alert_id: alertId,
        event_type: "stage8_2_ckd_warfarin_nsaid_near_miss",
        severity: "HIGH",
        detection_source: "PHARMACIST_REVIEW",
        description: "Pharmacist prevented dispensing of ibuprofen in a CKD patient taking warfarin.",
        potential_harm: "Renal deterioration and bleeding risk.",
        prevented_action: "Dispensing ibuprofen.",
        contributing_factors: ["ckd", "reduced_egfr", "warfarin", "ibuprofen", "elderly"],
        outcome_status: "HARM_PREVENTED",
        learning_status: "RECORDED",
      });
      const [review, evidence] = await Promise.all([
        clinicalApi.getPharmacyReview(pharmacistId, reviewId),
        clinicalApi.listLocalLearningEvidence(pharmacistId),
      ]);
      update({ heldReview: review, intervention, nearMiss, localEvidence: evidence });
      completeThrough("pharmacy");
      goToStage("handoff-operator", "Pharmacy near miss was recorded.");
      void held;
    });
  }

  async function continueAsOperator() {
    const admin = state.federationAdmin;
    const hospital = state.access?.hospitals.find((entry) => entry.id === admin?.hospital_id) ?? state.access?.hospitals.find((entry) => entry.code === "MEDX-CHN-001");
    if (!admin || !hospital) return;
    const session: PrototypeAccessSession = {
      hospitalId: hospital.id,
      hospitalCode: hospital.code,
      hospitalName: hospital.name,
      userId: admin.id,
      userName: admin.name,
      userEmail: admin.email,
      role: "FEDERATION_ADMIN",
      destination: "learning-network",
    };
    writeStoredSession(session);
    update({ session });
    await run("Loading evidence lineage", async () => {
      const lineage = await federationApi.listEvidenceLineage(admin.id, "MEDX-CHN-001");
      update({ session, lineage });
      goToStage("local-evidence", "Local learning evidence is ready.");
    });
  }

  async function runPrivateCollaboration() {
    const admin = state.federationAdmin;
    if (!admin) return;
    await run("Live Flower collaboration is running", async () => {
      const experiment = await federationApi.createExperiment(admin.id, {
        name: `Product review proof surfacing ${new Date().toISOString()}`,
        scenario: "baseline",
        configured_rounds: 3,
        deterministic_seed: 20260807,
      });
      const federationRun = await federationApi.runExperiment(admin.id, experiment.id, { rounds: 3, sentinel_enabled: true });
      const [lineage, versions] = await Promise.all([
        federationApi.listEvidenceLineage(admin.id, "MEDX-CHN-001"),
        federationApi.listModelVersions(admin.id),
      ]);
      const modelVersion = federationRun.model_versions.at(-1) ?? versions.find((version) => version.experiment_id === federationRun.experiment.id) ?? versions[0] ?? null;
      update({ federationRun, lineage, modelVersion });
      completeThrough("federation");
      goToStage("federation", "Private Flower collaboration proof is ready.");
    });
  }

  function beginHospitalBHandoff() {
    goToStage("handoff-hospital-b", "Hospital B handoff ready.");
  }

  function continueToHospitalB() {
    const hospital = state.access?.hospitals.find((entry) => entry.code === "MEDX-ALG-003");
    const rahul = state.hospitalBDoctor;
    if (!hospital || !rahul) return;
    const session: PrototypeAccessSession = {
      hospitalId: hospital.id,
      hospitalCode: hospital.code,
      hospitalName: hospital.name,
      userId: rahul.id,
      userName: rahul.name,
      userEmail: rahul.email,
      role: rahul.role,
      destination: "hospital-b-guided",
    };
    writeStoredSession(session);
    update({ session });
    goToStage("hospital-b", "Hospital B doctor stage ready.");
    void loadHospitalBContext(rahul.id);
  }

  async function loadHospitalBContext(doctorId = state.hospitalBDoctor?.id ?? activeSession?.userId) {
    if (!doctorId) return;
    await run("Loading Hospital B patient context", async () => {
      const patients = await clinicalApi.listPatients(doctorId);
      const ashaSummary = patients.find((patient) => patient.name === "Asha Iyer") ?? patients[0];
      if (!ashaSummary) throw new Error("Hospital B receiver patient not found");
      const asha = await clinicalApi.getPatient(doctorId, ashaSummary.id);
      const rxSummary = asha.existing_prescriptions.find((entry) => entry.item_summary.includes("Ibuprofen"));
      let ashaPrescription: Prescription;
      if (rxSummary) {
        ashaPrescription = await clinicalApi.getPrescription(doctorId, rxSummary.id);
      } else {
        const medications = await clinicalApi.listMedications(doctorId);
        const ibuprofen = medications.find((medication) => medication.generic_name.toLowerCase() === "ibuprofen");
        if (!ibuprofen) throw new Error("Ibuprofen medication seed not found for Hospital B guided reset");
        const draft = await clinicalApi.createPrescription(doctorId, { patient_id: asha.id, clinical_notes: GUIDED_HOSPITAL_B_NOTES });
        await clinicalApi.addPrescriptionItem(doctorId, draft.id, {
          medication_id: ibuprofen.id,
          dose: "400",
          unit: "mg",
          frequency: "Every 8 hours",
          duration: "5 days",
          route: "Oral",
          instructions: "Product review repeatable Hospital B ibuprofen order.",
        });
        ashaPrescription = await clinicalApi.getPrescription(doctorId, draft.id);
      }
      update({ asha, ashaPrescription, ashaReview: null, ashaTrace: null, inference: null, ashaCounterfactuals: [], ashaCleanReview: null, ashaCleanTrace: null });
      goToStage("hospital-b", "Hospital B patient context loaded.");
    });
  }

  async function evaluateHospitalBPattern() {
    const doctorId = activeSession?.userId ?? state.hospitalBDoctor?.id;
    const prescriptionId = state.ashaPrescription?.id;
    const modelVersion = state.modelVersion;
    if (!doctorId || !prescriptionId || !modelVersion) return;
    await run("Evaluating Hospital B deterministic review and federated signal", async () => {
      const [review, inference] = await Promise.all([
        clinicalApi.reviewPrescription(doctorId, prescriptionId, true),
        federationApi.localInference(doctorId, { prescription_id: prescriptionId, model_version_id: modelVersion.id }),
      ]);
      const trace = await clinicalApi.getAgentRun(doctorId, review.run_id);
      const prescription = await clinicalApi.getPrescription(doctorId, prescriptionId);
      update({ ashaReview: review, ashaTrace: trace, inference, ashaPrescription: prescription });
      completeThrough("hospital-b");
      goToStage("hospital-b-results", "Hospital B proof layers are ready.");
    });
  }

  async function evaluateHospitalBCounterfactual() {
    const doctorId = activeSession?.userId ?? state.hospitalBDoctor?.id;
    const prescriptionId = state.ashaPrescription?.id;
    if (!doctorId || !prescriptionId) return;
    await run("Evaluating Hospital B safer alternative", async () => {
      const counterfactuals = await clinicalApi.prescriptionCounterfactuals(doctorId, prescriptionId);
      update({ ashaCounterfactuals: counterfactuals });
      goToStage("hospital-b-counterfactual", "Counterfactual candidate is ready for review.");
    });
  }

  async function applyHospitalBCandidate() {
    const doctorId = activeSession?.userId ?? state.hospitalBDoctor?.id;
    const prescription = state.ashaPrescription;
    const candidate = firstCounterfactual(state.ashaCounterfactuals);
    if (!doctorId || !prescription || !candidate) return;
    await run("Applying candidate and re-reviewing Hospital B", async () => {
      const medications = await clinicalApi.listMedications(doctorId);
      const paracetamol = medications.find((medication) => medication.generic_name.toLowerCase() === candidate.candidate_alternative.toLowerCase());
      if (!paracetamol) throw new Error("Candidate alternative medication is unavailable");
      const targetItem = prescription.items.find((item) => item.id === candidate.prescription_item_id);
      if (!targetItem) throw new Error("Counterfactual candidate no longer matches a prescription item; refusing to apply to an unrelated item");
      await clinicalApi.updatePrescriptionItem(doctorId, prescription.id, targetItem.id, {
        medication_id: paracetamol.id,
        dose: "500",
        unit: "mg",
        frequency: "Every 6 hours as needed",
        duration: "3 days",
        route: "Oral",
        instructions: "Product review counterfactual candidate applied for clinician review.",
      });
      const cleanReview = await clinicalApi.reviewPrescription(doctorId, prescription.id, true);
      const cleanTrace = await clinicalApi.getAgentRun(doctorId, cleanReview.run_id);
      const cleanPrescription = await clinicalApi.getPrescription(doctorId, prescription.id);
      update({ ashaCleanReview: cleanReview, ashaCleanTrace: cleanTrace, ashaPrescription: cleanPrescription });
      goToStage("hospital-b-rereview", "Hospital B re-review completed.");
    });
  }

  async function loadSentinelProof() {
    const admin = state.federationAdmin;
    if (!admin) return;
    await run("Loading verified Sentinel replay", async () => {
      const proofs = await federationApi.listSentinelProofs(admin.id);
      const proof = proofs.find((entry) => entry.scenario === "poisoning") ?? proofs[0];
      if (!proof) throw new Error("Verified Sentinel proof is unavailable");
      const replay = await federationApi.replaySentinelProof(admin.id, proof.id);
      update({ sentinelProof: proof, sentinelReplay: replay, sentinelComparison: comparisonFromProof(proof) });
      completeThrough("sentinel");
      goToStage("sentinel", "Verified Sentinel replay loaded.");
    });
  }

  function finishJourney() {
    completeThrough("journey-complete");
    goToStage("journey-complete", "MedX guided journey complete.");
  }

  const allDisplayedTraceEvents = state.runTrace?.events.filter((event) => event.agent_name !== "agent_orchestrator") ?? [];
  const displayedTraceEvents = reviewMode === "playback" ? allDisplayedTraceEvents.slice(0, reviewStepCount) : allDisplayedTraceEvents;
  const bCounterfactual = firstCounterfactual(state.ashaCounterfactuals);

  const productSteps = workflowSteps(stage, maxCompletedIndex);
  const hospitalLabel = activeSession?.hospitalName ?? selectedHospital?.name ?? "MedX prototype access";
  const hospitalCode = activeSession?.hospitalCode ?? selectedHospital?.code ?? "MEDX";
  const userLabel = activeSession?.userName ?? selectedUser?.name ?? "Select a staff member";
  const roleLabel = activeSession ? formatRole(activeSession.role) : selectedUser ? formatRole(selectedUser.role) : "Prototype role";

  return (
    <main className="min-h-screen bg-clinical-canvas font-clinical text-clinical-ink">
      <div aria-live="polite" className="sr-only">{announcement}</div>
      <ProductTopBar
        hospitalCode={hospitalCode}
        hospitalName={hospitalLabel}
        role={roleLabel}
        userName={userLabel}
        currentTask={stageTitle(stage)}
        steps={productSteps}
        onSwitchUser={switchIdentity}
        actions={
          <div className="hidden flex-wrap items-center gap-2 md:flex">
            <Tag tone="warning">Research prototype</Tag>
            <Link href="/doctor" className="clinical-button-secondary min-h-9 px-3 py-1.5 text-xs">Doctor</Link>
            <Link href="/pharmacist/queue" className="clinical-button-secondary min-h-9 px-3 py-1.5 text-xs">Pharmacy</Link>
            <Link href="/federation" className="clinical-button-secondary min-h-9 px-3 py-1.5 text-xs">Federation</Link>
            <Link href="/sentinel" className="clinical-button-secondary min-h-9 px-3 py-1.5 text-xs">Sentinel</Link>
          </div>
        }
      />

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 rounded-[14px] border border-clinical-border bg-clinical-frost px-4 py-3 text-sm leading-6 text-clinical-muted">
          MedX is running with synthetic prototype data. It is not clinically validated, production authentication is not implemented, and federated scores are supporting signals rather than clinical probabilities.
        </div>

        <section ref={stageRegionRef} tabIndex={-1} aria-label="Current medication safety workflow" className="scroll-mt-5 outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue">
          {activeSession && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-clinical-border bg-clinical-surface px-4 py-3 shadow-clinicalCard">
              <div className="flex flex-wrap items-center gap-2">
                <Tag tone="blue">{identityLabel(activeSession)}</Tag>
                <Tag tone="muted">Prototype role access</Tag>
              </div>
              <button onClick={switchIdentity} className="clinical-button-secondary">Switch hospital or user</button>
            </div>
          )}
          {error && <div className="mb-5 rounded border border-clinical-critical/30 bg-clinical-critical/5 p-4 text-sm font-semibold text-clinical-critical">{error}</div>}
          {busyLabel && (
            <div role="status" className="mb-5 rounded border border-clinical-blue/25 bg-clinical-blue/5 p-4 text-sm font-semibold text-clinical-blue">
              {busyLabel}. Keep this tab open; the next verified state will move into view automatically.
            </div>
          )}

          {stage === "access" && (
            <AccessPanel
              access={state.access}
              loading={loadingAccess}
              selectedHospitalCode={selectedHospitalCode}
              selectedUserId={selectedUserId}
              selectedHospital={selectedHospital}
              selectedUser={selectedUser ?? null}
              onRetry={loadAccess}
              onSelectHospital={selectHospital}
              onSelectStaff={selectStaff}
              onContinue={continueFromAccess}
            />
          )}
          {stage === "workspace-destination" && activeSession && <WorkspaceDestinationPanel session={activeSession} />}
          {stage === "hospital-a-doctor" && (
            <DoctorNotReviewedPanel
              patient={state.meera}
              prescription={state.meeraPrescription}
              busyLabel={busyLabel}
              readOnly={false}
              onPrimary={runDoctorReview}
            />
          )}
          {stage === "doctor-review" && (
            <DoctorReviewPanel
              reviewMode={reviewMode}
              review={state.review}
              trace={state.runTrace}
              visibleEvents={displayedTraceEvents}
              alerts={state.meeraAlerts}
              counterfactuals={state.meeraCounterfactuals}
              busyLabel={busyLabel}
              readOnly={false}
              onRevise={() => goToStage("hospital-a-doctor", "Returned to doctor prescription review.")}
              onOverride={() => goToStage("doctor-override", "Doctor override decision stage ready.")}
              onShowFullTrace={() => setReviewStepCount(allDisplayedTraceEvents.length)}
            />
          )}
          {stage === "doctor-override" && (
            <OverridePanel
              alerts={state.meeraAlerts}
              reason={state.overrideReason}
              submittedAt={state.overrideSubmittedAt}
              prescription={state.finalisedPrescription ?? state.meeraPrescription}
              busyLabel={busyLabel}
              readOnly={false}
              onReason={(reason) => update({ overrideReason: reason })}
              onSubmit={submitOverrideAndQueue}
            />
          )}
          {stage === "handoff-pharmacy" && (
            <HandoffPanel
              title="Prescription sent to MEDX-CHN-001 Pharmacy"
              body="Dr. Anika Rao's override is preserved. MedX will not silently transform the active role; continue only when you are ready to act as Priya Menon."
              primary="Continue as Priya Menon"
              onPrimary={continueAsPriya}
            />
          )}
          {stage === "pharmacy" && (
            <PharmacyPanel
              detail={state.meeraReview}
              queueItem={state.pharmacyQueueItem}
              alerts={state.meeraAlerts}
              busyLabel={busyLabel}
              readOnly={false}
              onPrimary={holdAndRecordNearMiss}
            />
          )}
          {stage === "handoff-operator" && (
            <HandoffPanel
              title="Near miss recorded in MEDX-CHN-001"
              body="The pharmacist hold, intervention, near miss, and local learning evidence are persisted. Continue explicitly as the hospital learning operator."
              primary="Continue as Hospital Learning Operator"
              onPrimary={continueAsOperator}
            />
          )}
          {stage === "local-evidence" && (
            <LocalEvidencePanel
              evidence={state.localEvidence}
              nearMiss={state.nearMiss}
              intervention={state.intervention}
              lineage={state.lineage}
              busyLabel={busyLabel}
              readOnly={false}
              onPrimary={runPrivateCollaboration}
            />
          )}
          {stage === "federation" && (
            <FederationPanel
              run={state.federationRun}
              lineage={state.lineage}
              modelVersion={state.modelVersion}
              busyLabel={busyLabel}
              readOnly={false}
              onPrimary={state.modelVersion ? beginHospitalBHandoff : runPrivateCollaboration}
            />
          )}
          {stage === "handoff-hospital-b" && (
            <HandoffPanel
              title="Continue at MEDX-ALG-003 as Dr. Rahul Verma"
              body="The next stage uses Hospital B locally. MedX will not claim Hospital B retrieved Meera's record."
              primary="Continue as Dr. Rahul Verma"
              onPrimary={continueToHospitalB}
            />
          )}
          {stage === "hospital-b" && (
            <HospitalBContextPanel patient={state.asha} prescription={state.ashaPrescription} modelVersion={state.modelVersion} busyLabel={busyLabel} readOnly={false} onPrimary={evaluateHospitalBPattern} />
          )}
          {stage === "hospital-b-results" && (
            <HospitalBResultsPanel review={state.ashaReview} trace={state.ashaTrace} inference={state.inference} busyLabel={busyLabel} readOnly={false} onPrimary={evaluateHospitalBCounterfactual} />
          )}
          {stage === "hospital-b-counterfactual" && (
            <HospitalBCounterfactualPanel counterfactual={bCounterfactual} busyLabel={busyLabel} readOnly={false} onPrimary={applyHospitalBCandidate} />
          )}
          {stage === "hospital-b-rereview" && (
            <HospitalBRereviewPanel original={state.ashaReview} clean={state.ashaCleanReview} trace={state.ashaCleanTrace} busyLabel={busyLabel} readOnly={false} onPrimary={loadSentinelProof} />
          )}
          {stage === "sentinel" && (
            <SentinelPanel proof={state.sentinelProof} replay={state.sentinelReplay} comparison={state.sentinelComparison} busyLabel={busyLabel} readOnly={false} onPrimary={state.sentinelProof ? finishJourney : loadSentinelProof} />
          )}
          {stage === "journey-complete" && (
            <CompletionPanel
              prescription={state.finalisedPrescription ?? state.meeraPrescription}
              pharmacyReview={state.heldReview ?? state.meeraReview}
              evidence={state.localEvidence}
              federationRun={state.federationRun}
              sentinelProof={state.sentinelProof}
              onReplay={() => goToStage("access", "Replay from prototype access.")}
            />
          )}
        </section>
      </section>
    </main>
  );
}

function AccessPanel({
  access,
  loading,
  selectedHospitalCode,
  selectedUserId,
  selectedHospital,
  selectedUser,
  onRetry,
  onSelectHospital,
  onSelectStaff,
  onContinue,
}: {
  access: PrototypeAccessResponse | null;
  loading: boolean;
  selectedHospitalCode: string | null;
  selectedUserId: number | null;
  selectedHospital: PrototypeAccessHospital | null;
  selectedUser: PrototypeAccessUser | null;
  onRetry: () => void;
  onSelectHospital: (hospital: PrototypeAccessHospital) => void;
  onSelectStaff: (user: PrototypeAccessUser) => void;
  onContinue: () => void;
}) {
  if (loading) {
    return (
      <PanelShell title="Prototype access">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-28 animate-pulse rounded-[14px] bg-clinical-frost" />
          <div className="h-28 animate-pulse rounded-[14px] bg-clinical-frost" />
          <div className="h-28 animate-pulse rounded-[14px] bg-clinical-frost" />
        </div>
      </PanelShell>
    );
  }
  if (!access) {
    return (
      <PanelShell title="Prototype access unavailable" subtitle="No fallback identity was selected.">
        <button onClick={onRetry} className="clinical-button-primary">Retry</button>
      </PanelShell>
    );
  }
  const continueLabel = selectedUser
    ? selectedUser.role === "FEDERATION_ADMIN" || selectedUser.role === "HOSPITAL_ADMIN"
      ? `Enter Learning Network as ${selectedUser.name}`
      : `Continue as ${selectedUser.name}`
    : "Select hospital and staff";
  return (
    <PanelShell
      title="Enter the MedX Prototype"
      subtitle="Choose a hospital and staff role to enter its local MedX workspace."
      action={<Tag tone="warning">Prototype role access - production authentication is not implemented.</Tag>}
    >
      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-clinical-ink">Select hospital</legend>
        <div role="radiogroup" aria-label="Select hospital" className="mt-4 grid gap-4 md:grid-cols-3">
          {access.hospitals.map((hospital) => (
            <button key={hospital.code} role="radio" aria-checked={hospital.code === selectedHospitalCode} onClick={() => onSelectHospital(hospital)} className={`rounded-[14px] border p-5 text-left transition duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-clinical-blue focus:ring-offset-2 focus:ring-offset-clinical-canvas active:scale-[0.99] ${hospital.code === selectedHospitalCode ? "border-clinical-blue bg-clinical-blue/5 shadow-clinicalCard" : "border-clinical-border bg-clinical-surface hover:border-clinical-blue/40"}`}>
              <p className="text-lg font-semibold text-clinical-ink">{hospital.name}</p>
              <p className="mt-2 font-clinicalMono text-xs font-semibold text-clinical-blue">{hospital.code}</p>
              <p className="mt-2 text-sm text-clinical-muted">Prototype profile: {hospital.region}</p>
              <p className="mt-3 text-sm font-semibold text-clinical-ink">{hospital.users.length} staff role(s) available</p>
              <Tag tone={hospital.code === selectedHospitalCode ? "blue" : "muted"}>{hospital.code === selectedHospitalCode ? "Selected" : "Not selected"}</Tag>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-clinical-ink">Select staff member</legend>
        <div role="radiogroup" aria-label="Select staff member" className="mt-4 grid gap-4 md:grid-cols-2">
          {(selectedHospital?.users ?? []).map((user) => (
            <button key={user.id} role="radio" aria-checked={user.id === selectedUserId} onClick={() => onSelectStaff(user)} className={`rounded-[14px] border p-5 text-left transition duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-clinical-blue focus:ring-offset-2 focus:ring-offset-clinical-canvas active:scale-[0.99] ${user.id === selectedUserId ? "border-clinical-blue bg-clinical-blue/5 shadow-clinicalCard" : "border-clinical-border bg-clinical-surface hover:border-clinical-blue/40"}`}>
              <p className="text-lg font-semibold text-clinical-ink">{user.name}</p>
              <p className="mt-2 text-sm font-semibold text-clinical-blue">{formatRole(user.role)}</p>
              <p className="mt-2 text-sm text-clinical-muted">{selectedHospital?.code} | prototype staff</p>
              <p className="mt-3 text-sm font-semibold text-clinical-ink">Destination: {roleDestinationLabel(user)}</p>
              <Tag tone={user.id === selectedUserId ? "blue" : "muted"}>{user.id === selectedUserId ? "Selected" : "Not selected"}</Tag>
            </button>
          ))}
          {!selectedHospital && <p className="rounded-[14px] border border-clinical-border bg-clinical-frost p-5 text-sm text-clinical-muted">Select a hospital to see its staff.</p>}
        </div>
      </fieldset>
      <div className="mt-8 rounded-[14px] border border-clinical-border bg-clinical-frost p-5">
        <h3 className="text-lg font-semibold text-clinical-ink">Confirm access</h3>
        <p className="mt-3 text-sm text-clinical-muted">{selectedHospital && selectedUser ? `${selectedHospital.code} | ${selectedUser.name} | ${formatRole(selectedUser.role)} | ${roleDestinationLabel(selectedUser)}` : "Choose both a hospital and staff member to continue."}</p>
        <button disabled={!selectedHospital || !selectedUser} onClick={onContinue} className="clinical-button-primary mt-5">{continueLabel}</button>
      </div>
    </PanelShell>
  );
}

function WorkspaceDestinationPanel({ session }: { session: PrototypeAccessSession }) {
  const href = session.destination === "pharmacist-workspace" ? "/pharmacist/queue" : "/federation";
  const label = session.destination === "pharmacist-workspace" ? "Open Pharmacist Queue" : "Open Learning Network";
  return (
    <PanelShell title="Enter the correct workspace" subtitle={`${identityLabel(session)} is a valid prototype access session. This role uses a detailed workspace.`}>
      <Link href={href} className="clinical-button-primary">{label}</Link>
    </PanelShell>
  );
}

function ClinicalRiskMap({ patient, condition, medication, proposed }: { patient: string; condition: string; medication: string; proposed: string }) {
  const nodes = [
    ["Patient", patient],
    ["Renal context", condition],
    ["Active medication", medication],
    ["Proposed order", proposed],
  ];
  return (
    <ClinicalSummaryCard
      severity="critical"
      severityLabel="Review required"
      heading="Clinical risk relationship"
      meta="Medication safety review"
      whatHappened={
        <div className="grid gap-3 md:grid-cols-4">
          {nodes.map(([label, value]) => (
            <div key={label} className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
              <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">{label}</p>
              <p className="mt-2 min-h-12 text-sm font-semibold leading-6 text-clinical-ink">{value}</p>
            </div>
          ))}
        </div>
      }
      whyItMatters="MedX must explain both warfarin plus ibuprofen bleeding risk and CKD plus ibuprofen renal risk before any override can be audited."
    />
  );
}

function ReviewStatusCard({ reviewMode, review, alertCount, eventCount }: { reviewMode: string; review: AgentRunSummary | null; alertCount: number; eventCount: number }) {
  return (
    <div className="grid gap-4 rounded-[16px] border border-clinical-blue/20 bg-clinical-blue/5 p-5 lg:grid-cols-[1.4fr_0.6fr_0.6fr]">
      <div>
        <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.12em] text-clinical-blue">{reviewMode === "live" ? "Live execution" : "Verified trace playback"}</p>
        <p className="mt-2 text-lg font-semibold leading-7 text-clinical-ink">
          {reviewMode === "live" ? "MedX review is running against the current guided prescription." : `Verified trace playback from review run ${review?.run_id ?? "pending"}`}
        </p>
        <p className="mt-3 text-sm leading-6 text-clinical-muted">Live execution is labeled separately from replay. The trace below is persisted agent evidence, not a reconstructed animation.</p>
      </div>
      <MetricTile label="Blocking alerts" value={String(alertCount)} tone="rose" />
      <MetricTile label="Agent events" value={String(eventCount)} tone="blue" />
    </div>
  );
}

function DecisionFork({ left, right, selected }: { left: string; right: string; selected: string }) {
  return (
    <div className="mb-6 grid gap-3 rounded-[16px] border border-clinical-warning/25 bg-clinical-warning/5 p-5 md:grid-cols-[1fr_auto_1fr]">
      <div className="rounded-[14px] border border-clinical-border bg-clinical-surface p-4">
        <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Safer path</p>
        <p className="mt-2 text-lg font-semibold text-clinical-ink">{left}</p>
      </div>
      <div className="hidden items-center px-2 text-sm font-semibold text-clinical-warning md:flex">or</div>
      <div className="rounded-[14px] border border-clinical-warning/35 bg-clinical-warning/10 p-4">
        <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-warning">Audited override path</p>
        <p className="mt-2 text-lg font-semibold text-clinical-ink">{right}</p>
        <p className="mt-2 text-sm leading-6 text-clinical-muted">{selected}</p>
      </div>
    </div>
  );
}

function WorkflowChain({ steps }: { steps: string[][] }) {
  return (
    <div className="mb-6 grid gap-3 md:grid-cols-3">
      {steps.map(([title, body]) => (
        <div key={title} className="rounded-[14px] border border-clinical-border bg-clinical-surface p-4">
          <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-blue">Completed action</p>
          <h3 className="mt-2 text-base font-semibold text-clinical-ink">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-clinical-muted">{body}</p>
        </div>
      ))}
    </div>
  );
}

function PrivacyVaultDiagram({ evidenceId, status, audit }: { evidenceId: string; status: string; audit: string }) {
  return (
    <div className="mb-6 rounded-[16px] border border-clinical-teal/25 bg-clinical-teal/5 p-5">
      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <div>
          <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.12em] text-clinical-teal">Hospital-local vault</p>
          <h3 className="mt-2 text-xl font-semibold tracking-tight text-clinical-ink">Learning evidence is structured inside the site boundary.</h3>
          <p className="mt-3 text-sm leading-6 text-clinical-muted">No raw patient record left the hospital. The API returns lineage, prototype labeling, and an audit correlation ID for inspection.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <MetricTile label="Evidence" value={evidenceId} tone="mint" />
          <MetricTile label="Lineage" value={status} tone="blue" />
          <MetricTile label="Audit" value={shortHash(audit)} tone="amber" />
        </div>
      </div>
    </div>
  );
}

function FederationNetworkDiagram({ run, modelVersion }: { run: FederationExperimentDetail | null; modelVersion: FederationModelVersion | null }) {
  const hospitals = run?.datasets ?? [];
  return (
    <div className="mt-5 rounded-[16px] border border-clinical-border bg-clinical-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.12em] text-clinical-blue">Private collaboration</p>
          <h3 className="mt-2 text-xl font-semibold text-clinical-ink">Three hospitals train locally, then share model updates.</h3>
        </div>
        <Tag tone={modelVersion ? "verified" : "muted"}>{modelVersion ? `Model version #${modelVersion.id}` : "Awaiting model version"}</Tag>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {(hospitals.length ? hospitals : [{ hospital_code: "MEDX-CHN-001", hospital_name: "Hospital A" }, { hospital_code: "MEDX-REN-002", hospital_name: "Hospital C" }, { hospital_code: "MEDX-ALG-003", hospital_name: "Hospital B" }]).map((hospital) => (
          <div key={hospital.hospital_code} className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
            <p className="text-base font-semibold text-clinical-ink">{hospital.hospital_code}</p>
            <p className="mt-1 text-sm text-clinical-muted">{hospital.hospital_name}</p>
            <p className="mt-3 font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">Local training only</p>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-[14px] border border-clinical-teal/25 bg-clinical-teal/5 p-4 text-sm font-semibold text-clinical-ink">
        Model update prepared, then shared, then aggregated by Flower, then checked by Sentinel before a global model version appears.
      </p>
    </div>
  );
}

function LayerSeparationDiagram() {
  return (
    <div className="mb-6 grid gap-3 lg:grid-cols-3">
      <ResultBlock title="Layer 1: deterministic">
        <p>Hospital B reviews Asha locally for the same medication-risk pattern.</p>
      </ResultBlock>
      <ResultBlock title="Layer 2: federated signal">
        <p>Prototype federated risk signal comes from the shared model version, not Hospital A records.</p>
      </ResultBlock>
      <ResultBlock title="Layer 3: counterfactual">
        <p>Paracetamol is evaluated as a candidate alternative before Sentinel appears.</p>
      </ResultBlock>
    </div>
  );
}

function SentinelQuarantineDiagram({ baseline, sentinel, renalAction, effectiveWeight, aggregationOutcome }: { baseline: number; sentinel: number; renalAction: string; effectiveWeight: number; aggregationOutcome: string }) {
  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
      <div className="rounded-[16px] border border-clinical-critical/25 bg-clinical-critical/5 p-5">
        <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.12em] text-clinical-critical">Verified persisted proof</p>
        <div className="mt-4 flex items-end gap-4">
          <div>
            <p className="proof-number text-5xl font-semibold tracking-tight text-clinical-ink">{baseline}</p>
            <p className="text-sm font-semibold text-clinical-muted">Ordinary FedAvg false negatives</p>
          </div>
          <div className="pb-4 text-xl font-semibold text-clinical-teal">to</div>
          <div>
            <p className="proof-number text-5xl font-semibold tracking-tight text-clinical-teal">{sentinel}</p>
            <p className="text-sm font-semibold text-clinical-muted">MedX Sentinel false negatives</p>
          </div>
        </div>
        <p className="mt-4 text-base font-semibold text-clinical-ink">{baseline - sentinel} fewer false negatives in this deterministic prototype scenario.</p>
      </div>
      <div className="rounded-[16px] border border-clinical-teal/25 bg-clinical-teal/5 p-5">
        <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.12em] text-clinical-teal">Site-safety decision</p>
        <h3 className="mt-3 text-2xl font-semibold tracking-tight text-clinical-ink">MEDX-REN-002 {renalAction}</h3>
        <p className="mt-3 text-base font-semibold text-clinical-ink">Effective aggregation weight {effectiveWeight}</p>
        <p className="mt-3 rounded-[12px] border border-clinical-teal/25 bg-clinical-frost p-3 text-sm font-semibold leading-6 text-clinical-teal">{aggregationOutcome}</p>
        <p className="mt-3 text-sm leading-6 text-clinical-muted">Sentinel acts on a saved poisoning-scenario replay and does not claim a production guarantee.</p>
      </div>
    </div>
  );
}

function MetricTile({ label, value, tone }: { label: string; value: string; tone: "mint" | "blue" | "amber" | "rose" }) {
  const color = {
    mint: "text-clinical-teal border-clinical-teal/25 bg-clinical-teal/5",
    blue: "text-clinical-blue border-clinical-blue/25 bg-clinical-blue/5",
    amber: "text-clinical-warning border-clinical-warning/25 bg-clinical-warning/5",
    rose: "text-clinical-critical border-clinical-critical/25 bg-clinical-critical/5",
  }[tone];
  return (
    <div className={`rounded-[14px] border p-4 ${color}`}>
      <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] opacity-80">{label}</p>
      <p className="mt-2 break-words text-xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function DoctorNotReviewedPanel({ patient, prescription, busyLabel, readOnly, onPrimary }: { patient: PatientDetail | null; prescription: Prescription | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  return (
    <PanelShell title="Medication Safety Review" subtitle={`Patients / ${patient?.name ?? "Meera Krishnan"} / Prescription review`} action={<Tag tone="warning">Review required</Tag>}>
      <ClinicalRiskMap
        patient={patient?.name ?? "Meera Krishnan"}
        condition={labValue(patient, "eGFR")}
        medication={activeMedication(patient, "Warfarin")}
        proposed="Ibuprofen 400 mg every 8 hours"
      />
      <div className="grid gap-4 md:grid-cols-3">
        <InfoCard label="Patient" text={`${patient?.name ?? "Loading Meera"}${patient ? `, age ${patient.age}` : ""}`} />
        <InfoCard label="Dangerous context" text="CKD, reduced eGFR, active warfarin, proposed ibuprofen." />
        <InfoCard label="Review status" text="Not reviewed yet. Safety findings will appear after MedX reviews this prescription." />
      </div>
      <EvidenceGrid
        items={[
          ["Hospital", patient?.hospital?.code ?? "MEDX-CHN-001"],
          ["Conditions", patient?.diagnoses.join(", ") ?? "Loading"],
          ["Renal evidence", labValue(patient, "eGFR")],
          ["Active medication", activeMedication(patient, "Warfarin")],
          ["Proposed drug", "Ibuprofen 400 mg every 8 hours"],
          ["Prescription", prescription ? `#${prescription.id} | ${prescription.status}` : "Creating guided draft"],
        ]}
      />
      <PrimaryButton disabled={readOnly || !prescription || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onPrimary}>Run MedX Safety Review</PrimaryButton>
      <Details value={{ patient, prescription }} />
    </PanelShell>
  );
}

function DoctorReviewPanel({ reviewMode, review, trace, visibleEvents, alerts, counterfactuals, busyLabel, readOnly, onRevise, onOverride, onShowFullTrace }: { reviewMode: string; review: AgentRunSummary | null; trace: AgentRunDetail | null; visibleEvents: AgentEvent[]; alerts: ClinicalAlert[]; counterfactuals: CounterfactualMedication[]; busyLabel: string | null; readOnly: boolean; onRevise: () => void; onOverride: () => void; onShowFullTrace: () => void }) {
  const candidate = firstCounterfactual(counterfactuals);
  const totalAgentEvents = trace?.events.filter((event) => event.agent_name !== "agent_orchestrator").length ?? 0;
  return (
    <PanelShell title="Agent Findings" subtitle="Persisted decision-support events for the current prescription." action={<Link href={review?.run_id ? `/agent-trace?runId=${encodeURIComponent(review.run_id)}` : "/agent-trace"} className="clinical-button-secondary">Open Agent Trace</Link>}>
      <ReviewStatusCard reviewMode={reviewMode} review={review} alertCount={alerts.length} eventCount={totalAgentEvents} />
      <AgentTimeline events={visibleEvents} />
      {totalAgentEvents > visibleEvents.length && (
        <button onClick={onShowFullTrace} className="clinical-button-secondary mt-4">
          Show complete trace now
        </button>
      )}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <ResultBlock title="Deterministic clinical findings">{alerts.map((alert) => <AlertSummary key={alert.id} alert={alert} />)}</ResultBlock>
        <ResultBlock title="Prototype federated signal">
          <p>Source: {String(review?.evidence_summary?.evidence_type ?? "simulated_federated_prototype")}</p>
          <p>Signal: {String(review?.evidence_summary?.failure_boundary_signal ?? "prototype support only")}</p>
          <p>Limitations: not a clinically validated probability.</p>
        </ResultBlock>
        <ResultBlock title="Counterfactual candidate">
          <p className="font-semibold text-clinical-ink">Candidate alternative for clinician review: {candidate?.candidate_alternative ?? "Unavailable"}</p>
          <p>Removed findings: {candidate?.removed_findings.join(", ") || "None returned"}</p>
          <p>Remaining findings: {candidate?.remaining_findings.join(", ") || "None returned"}</p>
          <p>{candidate?.explanation}</p>
        </ResultBlock>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onRevise}>Revise Prescription</PrimaryButton>
        <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onOverride}>Override and Send to Pharmacy</PrimaryButton>
      </div>
      <Details value={{ review, trace, alerts, counterfactuals }} />
    </PanelShell>
  );
}

function OverridePanel({ alerts, reason, submittedAt, prescription, busyLabel, readOnly, onReason, onSubmit }: { alerts: ClinicalAlert[]; reason: string; submittedAt: string | null; prescription: Prescription | null; busyLabel: string | null; readOnly: boolean; onReason: (reason: string) => void; onSubmit: () => void }) {
  const alreadySubmitted = Boolean(submittedAt);
  return (
    <PanelShell title="Doctor Decision" subtitle="Choose a safer change or record an audited override before pharmacy verification." action={<Tag tone={alreadySubmitted ? "verified" : "warning"}>{alreadySubmitted ? "Override recorded" : "Reason required"}</Tag>}>
      <DecisionFork
        left="Revise prescription"
        right="Override and send to pharmacy"
        selected={alreadySubmitted ? "Persisted override is read-only and visible to pharmacy" : "Override requires a reason and does not erase blocking alerts"}
      />
      <ResultBlock title="Blocking findings being overridden">{alerts.filter((alert) => alert.is_blocking).map((alert) => <AlertSummary key={alert.id} alert={alert} />)}</ResultBlock>
      <label className="mt-6 block">
        <span className="text-sm font-semibold text-clinical-ink">{alreadySubmitted ? "Persisted doctor override reason" : "Override reason required"}</span>
        <textarea disabled={readOnly || alreadySubmitted} value={reason} onChange={(event) => onReason(event.target.value)} className="clinical-field mt-3 min-h-32 w-full" />
      </label>
      {submittedAt && (
        <EvidenceGrid items={[["Doctor", "Dr. Anika Rao"], ["Decision", "CONTINUE_WITH_OVERRIDE"], ["Reason", reason], ["Audit timestamp", submittedAt], ["Prescription status", guidedPrescriptionStatus(prescription)]]} />
      )}
      <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onSubmit}>{alreadySubmitted ? "Send to MEDX-CHN-001 Pharmacy" : "Submit Override and Queue Pharmacy"}</PrimaryButton>
      <Details value={{ alerts, reason, prescription }} />
    </PanelShell>
  );
}

function PharmacyPanel({ detail, queueItem, alerts, busyLabel, readOnly, onPrimary }: { detail: PharmacyReviewDetail | null; queueItem: PharmacyQueueItem | null; alerts: ClinicalAlert[]; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  const override = detail?.doctor_overrides[0];
  const medicationSummary = queueItem?.medications.join(", ") || detail?.prescription.items.map((item) => `Medication #${item.medication_id} ${item.dose}${item.unit}`).join(", ") || "Ibuprofen";
  return (
    <PanelShell title="Pharmacist Safety Net" subtitle="Priya Menon reviews the doctor override before dispensing." action={<Tag tone="critical">High-risk verification</Tag>}>
      <WorkflowChain
        steps={[
          ["Agent warning", `${alerts.length} blocking alert(s) remain visible`],
          ["Doctor override", override?.reason_text ?? "Override reason pending"],
          ["Pharmacist decision", "Hold before dispensing and record near miss"],
        ]}
      />
      <EvidenceGrid
        items={[
          ["Patient", `${detail?.patient.name ?? "Meera Krishnan"}${detail?.patient.age ? `, age ${detail.patient.age}` : ""}`],
          ["Drug", medicationSummary],
          ["Clinical context", `${detail?.patient.diagnoses.join(", ") ?? "CKD"}; ${labValue(detail?.patient ?? null, "eGFR")}; ${activeMedication(detail?.patient ?? null, "Warfarin")}`],
          ["MedX findings", alerts.map((alert) => `${alert.title} (${alert.severity})`).join("; ")],
          ["Doctor override", override ? `${override.reason_text}` : "Override pending"],
          ["Pharmacy review", `Review #${queueItem?.review_id ?? detail?.review.id ?? "pending"} | ${detail?.review.status ?? queueItem?.review_status ?? "CREATED"}`],
          ["Prescription status", guidedPrescriptionStatus(detail?.prescription ?? null, detail)],
        ]}
      />
      <PrimaryButton disabled={readOnly || Boolean(busyLabel) || !detail} busyLabel={busyLabel} onClick={onPrimary}>Hold Prescription and Record Near Miss</PrimaryButton>
      <Details value={{ queueItem, detail }} />
    </PanelShell>
  );
}

function LocalEvidencePanel({ evidence, nearMiss, intervention, lineage, busyLabel, readOnly, onPrimary }: { evidence: LocalLearningEvidence[]; nearMiss: NearMiss | null; intervention: PharmacistIntervention | null; lineage: EvidenceLineage[]; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  const current = evidence.find((entry) => nearMiss && entry.source_type === "NEAR_MISS" && entry.source_id === nearMiss.id) ?? evidence[0] ?? null;
  const currentLineage = current ? lineage.find((entry) => entry.evidence_id === current.id) : null;
  return (
    <PanelShell title="Local Learning Evidence" subtitle="The held prescription becomes hospital-local structured evidence with patient identifiers excluded." action={<Tag tone="verified">Hospital-local</Tag>}>
      <PrivacyVaultDiagram
        evidenceId={current ? `#${current.id}` : "Pending"}
        status={currentLineage?.state ?? "LOCAL_ONLY"}
        audit={currentLineage?.audit_correlation_id ?? "Audit correlation pending"}
      />
      <EvidenceGrid
        items={[
          ["Evidence ID", current ? `#${current.id}` : "Pending"],
          ["Pattern", clinicalPattern(current)],
          ["Source", `${current?.source_type ?? "NEAR_MISS"} #${current?.source_id ?? nearMiss?.id ?? "pending"}`],
          ["Hospital", "MEDX-CHN-001"],
          ["Created", current?.created_at ?? "Pending"],
          ["Patient identifiers", "Excluded"],
          ["Lineage status", currentLineage?.state ?? "LOCAL_ONLY"],
          ["Federation inclusion", currentLineage?.federation_experiment_id ? `Experiment #${currentLineage.federation_experiment_id}` : "Not included yet"],
          ["Intervention ID", intervention ? `#${intervention.id}` : "Pending"],
          ["Near-miss ID", nearMiss ? `#${nearMiss.id}` : "Pending"],
        ]}
      />
      <p className="mt-5 rounded-[14px] border border-clinical-teal/25 bg-clinical-teal/5 p-4 text-sm font-semibold text-clinical-ink">{STAGE8_PRIVACY_BOUNDARY}</p>
      <PrimaryButton disabled={readOnly || Boolean(busyLabel) || evidence.length === 0} busyLabel={busyLabel} onClick={onPrimary}>Run Private Collaboration</PrimaryButton>
      <Details value={{ evidence, nearMiss, intervention, lineage }} />
    </PanelShell>
  );
}

function FederationPanel({ run, lineage, modelVersion, busyLabel, readOnly, onPrimary }: { run: FederationExperimentDetail | null; lineage: EvidenceLineage[]; modelVersion: FederationModelVersion | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  const client = run?.client_results.find((entry) => entry.hospital_id === 1) ?? run?.client_results[0];
  const sentinel = run?.events.find((event) => event.title.toLowerCase().includes("sentinel") || event.event_type.toLowerCase().includes("sentinel"));
  const steps = [
    ["Local evidence included", lineage[0] ? `Evidence #${lineage[0].evidence_id}` : "Waiting for lineage"],
    ["Dataset manifest updated", shortHash(client?.dataset_manifest_hash)],
    ["Hospital-local training completed", client ? `Client result #${client.id}; workflow-derived ${client.workflow_derived_count}` : "Waiting for client result"],
    ["Model update prepared", client ? `Hospital client ${client.hospital_id}; local sample count ${client.local_sample_count}` : "Waiting for local update"],
    ["Model update shared", client ? `Parameter ${shortHash(client.parameter_hash)}; no raw patient record left the hospital` : "Waiting for model update"],
    ["Flower aggregation completed", run ? `Experiment #${run.experiment.id}; rounds ${run.rounds.length}` : "Waiting for experiment"],
    ["Sentinel aggregation action applied", sentinel?.detail ?? "Sentinel enabled in run summary"],
    ["Global model version available", modelVersion ? `Model version #${modelVersion.id}` : "Waiting for model version"],
  ];
  return (
    <PanelShell title="Private Flower Collaboration" subtitle="Hospitals train locally and share model updates plus approved aggregate metadata." action={<Tag tone={run ? "verified" : "blue"}>{run ? "Execution complete" : "Ready"}</Tag>}>
      <p className="rounded-[14px] border border-clinical-blue/25 bg-clinical-blue/5 p-4 text-sm font-semibold text-clinical-blue">{busyLabel ? "Live Flower collaboration is running" : run ? `Verified execution summary from Experiment ${run.experiment.id}` : "Ready to start live Flower collaboration"}</p>
      <FederationNetworkDiagram run={run} modelVersion={modelVersion} />
      <Timeline steps={steps} />
      <p className="mt-5 rounded-[14px] border border-clinical-teal/25 bg-clinical-teal/5 p-4 text-sm font-semibold text-clinical-ink">No raw patient record left the hospital.</p>
      <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onPrimary}>{modelVersion ? "Continue at MEDX-ALG-003" : "Run Private Collaboration"}</PrimaryButton>
      <Details value={{ run, lineage, modelVersion }} />
    </PanelShell>
  );
}

function HospitalBContextPanel({ patient, prescription, modelVersion, busyLabel, readOnly, onPrimary }: { patient: PatientDetail | null; prescription: Prescription | null; modelVersion: FederationModelVersion | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  return (
    <PanelShell title="Hospital B Similar Pattern" subtitle="Hospital B evaluates its own local patient context against a similar medication pattern." action={<Tag tone="blue">MEDX-ALG-003</Tag>}>
      <ClinicalRiskMap
        patient={patient?.name ?? "Asha Iyer"}
        condition={patient?.diagnoses.join(", ") ?? "CKD"}
        medication={activeMedication(patient, "Warfarin")}
        proposed="Local ibuprofen prescription"
      />
      <EvidenceGrid items={[["Patient", patient?.name ?? "Asha Iyer"], ["Hospital", patient?.hospital?.code ?? "MEDX-ALG-003"], ["Local context", `${patient?.diagnoses.join(", ") ?? "CKD"}; ${activeMedication(patient, "Warfarin")}`], ["Prescription", prescription ? `#${prescription.id} | ibuprofen pattern` : "Loading"], ["Model version", modelVersion ? `#${modelVersion.id}` : "Required from federation"]]} />
      <PrimaryButton disabled={readOnly || Boolean(busyLabel) || !prescription || !modelVersion} busyLabel={busyLabel} onClick={onPrimary}>Evaluate Similar Medication Pattern</PrimaryButton>
      <Details value={{ patient, prescription, modelVersion }} />
    </PanelShell>
  );
}

function HospitalBResultsPanel({ review, trace, inference, busyLabel, readOnly, onPrimary }: { review: AgentRunSummary | null; trace: AgentRunDetail | null; inference: FederationInferenceResponse | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  return (
    <PanelShell title="Hospital B Proof Layers" subtitle="Local rules, federated supporting signal, and trace provenance are shown as separate layers." action={<Tag tone="warning">Clinician review</Tag>}>
      <LayerSeparationDiagram />
      <div className="grid gap-4 lg:grid-cols-3">
        <ResultBlock title="Local deterministic safety finding">{review?.alerts.map((alert) => <AlertSummary key={alert.id} alert={alert} />)}</ResultBlock>
        <ResultBlock title="Prototype federated risk signal">
          <p>Signal band: {inference?.signal_band ?? "Unavailable"}</p>
          <p>Score: {inference?.prototype_model_score ?? "Unavailable"} (not a clinical probability)</p>
          <p>Model version: {inference?.model_version_id ?? "Unavailable"}</p>
          <p>No Hospital A patient record is retrieved.</p>
        </ResultBlock>
        <ResultBlock title="Trace provenance"><p>Run: {review?.run_id}</p><p>Events: {trace?.events.length ?? 0}</p><p>Hospital B local review only.</p></ResultBlock>
      </div>
      <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onPrimary}>Evaluate Safer Alternative</PrimaryButton>
      <Details value={{ review, trace, inference }} />
    </PanelShell>
  );
}

function HospitalBCounterfactualPanel({ counterfactual, busyLabel, readOnly, onPrimary }: { counterfactual: CounterfactualMedication | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  return (
    <PanelShell title="Counterfactual Candidate" subtitle="A safer medication candidate is prepared for clinician review, not autonomously prescribed." action={<Tag tone="blue">Candidate only</Tag>}>
      <ResultBlock title="Candidate alternative for clinician review">
        <p>Candidate: {counterfactual?.candidate_alternative ?? "Unavailable"}</p>
        <p>Original findings: {counterfactual?.original_deterministic_findings.map((entry) => String(entry.title)).join("; ")}</p>
        <p>Removed findings: {counterfactual?.removed_findings.join(", ") || "None"}</p>
        <p>Remaining findings: {counterfactual?.remaining_findings.join(", ") || "None"}</p>
        <p>{counterfactual?.explanation}</p>
      </ResultBlock>
      <PrimaryButton disabled={readOnly || Boolean(busyLabel) || !counterfactual} busyLabel={busyLabel} onClick={onPrimary}>Apply Candidate and Re-review</PrimaryButton>
      <Details value={counterfactual} />
    </PanelShell>
  );
}

function HospitalBRereviewPanel({ original, clean, trace, busyLabel, readOnly, onPrimary }: { original: AgentRunSummary | null; clean: AgentRunSummary | null; trace: AgentRunDetail | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  return (
    <PanelShell title="Before And After Re-review" subtitle="The original ibuprofen findings are compared with the clinician-review candidate." action={<Tag tone="verified">Re-reviewed</Tag>}>
      <div className="grid gap-4 md:grid-cols-2">
        <ResultBlock title="Before candidate">{original?.alerts.map((alert) => <AlertSummary key={alert.id} alert={alert} />)}</ResultBlock>
        <ResultBlock title="After candidate">{clean?.alerts.length ? clean.alerts.map((alert) => <AlertSummary key={alert.id} alert={alert} />) : <p className="font-semibold text-clinical-verified">Ibuprofen-specific blocking pattern removed in the backend re-review.</p>}</ResultBlock>
      </div>
      <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onPrimary}>Continue to Sentinel Protection</PrimaryButton>
      <Details value={{ clean, trace }} />
    </PanelShell>
  );
}

function SentinelPanel({ proof, replay, comparison, busyLabel, readOnly, onPrimary }: { proof: SentinelComparisonProof | null; replay: SentinelReplayResponse | null; comparison: SentinelCompareResponse | null; busyLabel: string | null; readOnly: boolean; onPrimary: () => void }) {
  const baseline = metricNumber(comparison?.baseline_metrics.macro, "false_negative_count");
  const sentinel = metricNumber(comparison?.sentinel_metrics.macro, "false_negative_count");
  const renal = proof?.client_actions.find((action) => action.hospital_code === "MEDX-REN-002");
  const renalSite = proof?.site_recommendations.find((entry) => entry.hospital_code === "MEDX-REN-002");
  const renalAction = renal?.action === "QUARANTINE" ? "QUARANTINED" : (renal?.action ?? "QUARANTINED");
  const aggregationOutcome = aggregationOutcomeLabel(replay?.run ?? null);
  return (
    <PanelShell title="Sentinel Protection Proof" subtitle="Saved verified poisoning-scenario replay, separate from the newly recorded near miss." action={<Tag tone="warning">Deterministic prototype evidence</Tag>}>
      {!proof && <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onPrimary}>See How MedX Protects Shared Learning</PrimaryButton>}
      {proof && (
        <>
          <p className="rounded-[14px] border border-clinical-blue/25 bg-clinical-blue/5 p-4 text-sm font-semibold text-clinical-blue">Verified poisoning-scenario replay. This saved replay is separate from the new near miss and does not claim a guarantee.</p>
          <SentinelQuarantineDiagram baseline={baseline} sentinel={sentinel} renalAction={renalAction} effectiveWeight={renal?.effective_weight ?? 0} aggregationOutcome={aggregationOutcome} />
          <EvidenceGrid items={[["Ordinary FedAvg", `${baseline} false negatives`], ["MedX Sentinel", `${sentinel} false negatives`], ["Outcome", `${falseNegativeReduction(comparison)} fewer false negatives in this deterministic prototype scenario`], ["MEDX-REN-002", renalAction], ["Effective aggregation weight", String(renal?.effective_weight ?? 0)], ["Aggregation outcome", aggregationOutcome], ["Site-specific fallback", renalSite?.recommendation ?? "ABSTAIN_TO_LOCAL_FALLBACK"], ["Update-trust decision", renal?.flags.join(", ") ?? "Trust signals applied"], ["Replay label", replay?.label ?? "Replay of verified persisted run"]]} />
          <PrimaryButton disabled={readOnly || Boolean(busyLabel)} busyLabel={busyLabel} onClick={onPrimary}>Complete Guided Journey</PrimaryButton>
        </>
      )}
      <Details value={{ proof, replay, comparison }} />
    </PanelShell>
  );
}

function CompletionPanel({
  prescription,
  pharmacyReview,
  evidence,
  federationRun,
  sentinelProof,
  onReplay,
}: {
  prescription: Prescription | null;
  pharmacyReview: PharmacyReviewDetail | null;
  evidence: LocalLearningEvidence[];
  federationRun: FederationExperimentDetail | null;
  sentinelProof: SentinelComparisonProof | null;
  onReplay: () => void;
}) {
  return (
    <PanelShell title="Guided MedX Journey Complete" subtitle="The medication safety workflow is complete across doctor, pharmacy, local learning, federation, Hospital B, and Sentinel.">
      <EvidenceGrid
        items={[
          ["Doctor outcome", `Prescription #${prescription?.id ?? "pending"} | ${prescription?.status ?? "completed doctor decision"}`],
          ["Pharmacist outcome", `Review #${pharmacyReview?.review.id ?? "pending"} | ${pharmacyReview?.review.status ?? "held for safety"}`],
          ["Local learning", `${evidence.length} hospital-local evidence item(s) visible`],
          ["Federation proof", federationRun ? `Experiment #${federationRun.experiment.id} | ${federationRun.experiment.status}` : "Private collaboration proof available earlier in journey"],
          ["Sentinel replay", sentinelProof ? `Proof #${sentinelProof.id} | ${sentinelProof.verification_status}` : "Verified proof not loaded"],
          ["Privacy boundary", "Raw patient records stayed inside their hospital workspaces"],
        ]}
      />
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <button onClick={onReplay} className="clinical-button-primary">Replay this journey</button>
        <Link href="/federation" className="clinical-button-secondary text-center">Inspect technical proof</Link>
        <Link href="/" className="clinical-button-secondary text-center">End prototype session</Link>
      </div>
      <Details value={{ prescription, pharmacyReview, evidence, federationRun, sentinelProof }} />
    </PanelShell>
  );
}

function HandoffPanel({ title, body, primary, onPrimary }: { title: string; body: string; primary: string; onPrimary: () => void }) {
  return (
    <div className="clinical-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-clinical-ink sm:text-[38px]">{title}</h1>
          <p className="mt-4 max-w-3xl text-[15px] leading-7 text-clinical-muted">{body}</p>
        </div>
        <Tag tone="blue">Role handoff</Tag>
      </div>
      <button onClick={onPrimary} className="clinical-button-primary mt-6">{primary}</button>
    </div>
  );
}

function PanelShell({ title, subtitle, action, children }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="clinical-surface p-5 sm:p-8 lg:p-9">
      <div className="flex flex-col gap-4 border-b border-clinical-border/80 pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="type-page-title max-w-3xl">{title}</h1>
          {subtitle && <p className="mt-4 max-w-2xl text-[15px] leading-7 text-clinical-muted">{subtitle}</p>}
        </div>
        {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
      </div>
      <div className="mt-7">{children}</div>
    </div>
  );
}

function InfoCard({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-[18px] bg-clinical-frost p-5">
      <p className="text-[12px] font-semibold text-clinical-muted">{label}</p>
      <p className="mt-3 text-[16px] font-semibold leading-7 tracking-[-0.012em] text-clinical-ink">{text}</p>
    </div>
  );
}

function ResultBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-clinical-frost p-5 text-sm leading-6 text-clinical-muted">
      <h3 className="type-card-title">{title}</h3>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}

function AlertSummary({ alert }: { alert: ClinicalAlert }) {
  return (
    <div className="rounded-[12px] border border-clinical-border bg-clinical-frost p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold text-clinical-ink">{alert.title}</p>
        <Tag tone={alert.severity === "HIGH" || alert.severity === "CRITICAL" ? "critical" : "warning"}>{alert.severity}</Tag>
      </div>
      <p className="mt-2 text-xs font-semibold text-clinical-muted">Blocking: {alert.is_blocking ? "yes" : "no"} | Status: {alert.status}</p>
      <p className="mt-2 text-sm text-clinical-ink/90">{alert.clinician_explanation}</p>
      <p className="mt-2 text-xs text-clinical-muted">{alert.technical_reason}</p>
    </div>
  );
}

function AgentTimeline({ events }: { events: AgentEvent[] }) {
  return (
    <div className="mt-6 grid gap-3">
      {events.map((event) => (
        <div key={event.id} className="rounded-[18px] bg-clinical-frost p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="type-card-title">{friendlyAgentName(event.agent_name)}</h3>
            <Tag tone={event.execution_status === "COMPLETED" ? "verified" : event.execution_status === "FAILED" ? "critical" : "blue"}>{event.execution_status}</Tag>
          </div>
          <p className="mt-2 text-sm text-clinical-muted">{agentPurpose(event.agent_name)}</p>
          <EvidenceGrid items={[["Input", json(event.input_summary).slice(0, 180)], ["Decision", event.decision], ["Output", event.action], ["Explanation", event.explanation], ["Confidence", event.confidence == null ? "Not returned" : String(event.confidence)], ["Trace order", event.completed_at ?? event.created_at]]} compact />
        </div>
      ))}
    </div>
  );
}

function Timeline({ steps }: { steps: string[][] }) {
  return (
    <div className="mt-7 grid gap-2">
      {steps.map(([title, detail]) => (
        <div key={title} className="grid gap-2 border-b border-clinical-border/70 py-4 last:border-b-0 sm:grid-cols-[14rem_1fr]">
          <p className="font-semibold text-clinical-ink"><Tag tone="verified">Complete</Tag><span className="ml-2">{title}</span></p>
          <p className="mt-2 text-sm text-clinical-muted">{detail}</p>
        </div>
      ))}
    </div>
  );
}

function EvidenceGrid({ items, compact = false }: { items: string[][]; compact?: boolean }) {
  return (
    <div className={`mt-6 grid gap-x-5 gap-y-4 ${compact ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 border-t border-clinical-border/80 pt-3">
          <p className="text-[12px] font-semibold text-clinical-muted">{label}</p>
          <p className="tabular-data mt-2 break-words text-[15px] font-semibold leading-6 text-clinical-ink">{value || "Unavailable"}</p>
        </div>
      ))}
    </div>
  );
}

function PrimaryButton({ children, disabled, busyLabel, onClick }: { children: React.ReactNode; disabled: boolean; busyLabel: string | null; onClick: () => void }) {
  return (
    <button disabled={disabled} onClick={onClick} className="clinical-button-primary mt-7">
      {busyLabel ?? children}
    </button>
  );
}

function Details({ value }: { value: unknown }) {
  return (
    <TechnicalProofDisclosure label="View technical proof">
      <EvidenceGrid items={technicalProofSummary(value)} compact />
      <div className="mt-5 rounded-[12px] border border-clinical-border bg-clinical-surface p-4">
        <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Complete backend payload</p>
        <pre className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-clinical-ink">{JSON.stringify(value, null, 2)}</pre>
      </div>
    </TechnicalProofDisclosure>
  );
}

function technicalProofSummary(value: unknown): string[][] {
  if (!value || typeof value !== "object") {
    return [["Proof status", "Waiting for backend evidence"], ["Payload", "No technical payload has been returned yet"]];
  }

  const record = value as Record<string, unknown>;
  const patient = record.patient as PatientDetail | null | undefined;
  const prescription = record.prescription as Prescription | null | undefined;
  const trace = record.trace as AgentRunDetail | null | undefined;
  const review = record.review as AgentRunSummary | null | undefined;
  const proof = record.proof as SentinelComparisonProof | null | undefined;
  const replay = record.replay as SentinelReplayResponse | null | undefined;
  const alerts = Array.isArray(record.alerts) ? (record.alerts as ClinicalAlert[]) : null;

  if ("patient" in record || "prescription" in record) {
    return [
      ["Proof status", patient && prescription ? "Clinical context hydrated from public APIs" : "Clinical context is hydrating"],
      ["Patient evidence", patient ? `${patient.name}, age ${patient.age}; ${patient.diagnoses.join(", ")}` : "Waiting for Meera patient detail"],
      ["Prescription evidence", prescription ? `Prescription #${prescription.id} | ${prescription.status} | ${prescription.items.length} item(s)` : "Waiting for guided draft prescription"],
      ["Source", "Live backend clinical API"],
    ];
  }

  if (trace || review || alerts) {
    return [
      ["Proof status", trace && review ? "Agent review trace loaded" : "Agent review evidence is loading"],
      ["Run", review?.run_id ?? trace?.run_id ?? "Waiting for run id"],
      ["Agent events", trace ? `${trace.events.length} persisted event(s)` : "Waiting for trace events"],
      ["Alerts", alerts ? `${alerts.length} persisted alert(s)` : "Waiting for alert list"],
    ];
  }

  if (proof || replay || "comparison" in record) {
    return [
      ["Proof status", proof ? `Saved Sentinel proof #${proof.id} | ${proof.verification_status}` : "Waiting for saved Sentinel proof"],
      ["Replay", replay?.label ?? "Waiting for replay label"],
      ["Scenario", proof?.scenario ?? "poisoning"],
      ["Boundary", "Saved verified replay; no production guarantee claimed"],
    ];
  }

  return [
    ["Proof status", "Backend evidence loaded"],
    ["Payload type", Object.keys(record).join(", ") || "Object"],
    ["Source", "Live MedX prototype API"],
  ];
}

function labValue(patient: PatientDetail | null, name: string) {
  const lab = patient?.relevant_labs.find((entry) => String(entry.name).toLowerCase() === name.toLowerCase());
  return lab ? `${String(lab.name)} ${String(lab.value)} (${String(lab.label ?? "prototype data")})` : "Reduced eGFR context pending";
}

function activeMedication(patient: PatientDetail | null, name: string) {
  const medication = patient?.active_medications.find((entry) => String(entry.name).toLowerCase() === name.toLowerCase());
  return medication ? `${String(medication.name)} ${String(medication.dose ?? "")} ${String(medication.frequency ?? "")}` : `${name} active`;
}
