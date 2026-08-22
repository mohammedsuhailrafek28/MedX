import type {
  LocalLearningEvidence,
  PrototypeAccessResponse,
  PrototypeAccessUser,
} from "@/lib/clinical-api";
import type { EvidenceLineage } from "@/lib/federation-api";

export type Stage8Stage =
  | "access"
  | "hospital-a-doctor"
  | "pharmacy"
  | "local-evidence"
  | "federation"
  | "hospital-b"
  | "sentinel";

export type Stage8Destination =
  | "doctor-guided"
  | "pharmacist-workspace"
  | "learning-network"
  | "hospital-b-guided";

export type PrototypeAccessSession = {
  hospitalId: number;
  hospitalCode: string;
  hospitalName: string;
  userId: number;
  userName: string;
  userEmail: string;
  role: PrototypeAccessUser["role"];
  destination: Stage8Destination;
};

export const STAGE8_SESSION_KEY = "medx.stage8.prototypeAccessSession.v1";
export const STAGE8_PROGRESS_KEY = "medx.stage8.guidedProgress.v2";

export const STAGE8_STAGE_ORDER: Stage8Stage[] = [
  "access",
  "hospital-a-doctor",
  "pharmacy",
  "local-evidence",
  "federation",
  "hospital-b",
  "sentinel",
];

export const STAGE8_PRIVACY_BOUNDARY =
  "This evidence remains within MEDX-CHN-001. Only the resulting model update can leave the hospital.";

export const STAGE8_SENTINEL_REPLAY_LABEL = "Verified poisoning-scenario replay";

export const STAGE8_SIGNAL_LABELS = {
  deterministic: "Deterministic safety finding",
  federated: "Prototype federated risk signal",
  counterfactual: "Candidate alternative for clinician review",
} as const;

export function selectPrototypeUser(
  access: PrototypeAccessResponse,
  hospitalCode: string,
  role: PrototypeAccessUser["role"],
  email?: string,
) {
  const hospital = access.hospitals.find((entry) => entry.code === hospitalCode);
  return hospital?.users.find((user) => user.role === role && (!email || user.email === email)) ?? null;
}

export function formatRole(role: PrototypeAccessUser["role"]) {
  return {
    DOCTOR: "Doctor",
    PHARMACIST: "Pharmacist",
    HOSPITAL_ADMIN: "Hospital Learning Operator",
    FEDERATION_ADMIN: "Federation Operator",
  }[role];
}

export function destinationForUser(user: PrototypeAccessUser): Stage8Destination {
  if (user.role === "DOCTOR" && user.email === "anika.rao@medx-demo.local") return "doctor-guided";
  if (user.role === "DOCTOR" && user.email === "rahul.verma@medx-demo.local") return "hospital-b-guided";
  if (user.role === "PHARMACIST") return "pharmacist-workspace";
  return "learning-network";
}

/**
 * Human-readable landing destination for a seeded identity, shown during
 * Secure Workspace Access so a judge/user knows what entering as that
 * identity will do before they commit. Mirrors the equivalent label already
 * used inside the guided demo's own prototype-access stage.
 */
export function roleDestinationLabel(user: PrototypeAccessUser) {
  const destination = destinationForUser(user);
  if (destination === "doctor-guided") return "Guided Hospital A doctor stage";
  if (destination === "hospital-b-guided") return "Guided Hospital B receiver stage";
  if (destination === "pharmacist-workspace") return "Pharmacist queue workspace";
  return "Hospital learning and federation workspace";
}

/** Route a confirmed seeded identity should land on after Secure Workspace Access. */
export function workspaceHrefForDestination(destination: Stage8Destination): string {
  if (destination === "doctor-guided" || destination === "hospital-b-guided") return "/demo";
  if (destination === "pharmacist-workspace") return "/pharmacist/queue";
  return "/federation";
}

export function identityLabel(session: PrototypeAccessSession): string;
export function identityLabel(user: PrototypeAccessUser | null, hospitalCode?: string): string;
export function identityLabel(userOrSession: PrototypeAccessUser | PrototypeAccessSession | null, hospitalCode = "hospital pending") {
  if (!userOrSession) return "Prototype role not selected";
  if ("hospitalCode" in userOrSession) {
    return `${userOrSession.hospitalCode} | ${userOrSession.userName} | ${formatRole(userOrSession.role)}`;
  }
  return `${userOrSession.name} | ${userOrSession.role} | ${hospitalCode}`;
}

export function validatePrototypeSession(access: PrototypeAccessResponse, session: PrototypeAccessSession | null) {
  if (!session) return { valid: false as const, reason: "missing_session" };
  const hospital = access.hospitals.find((entry) => entry.id === session.hospitalId && entry.code === session.hospitalCode);
  if (!hospital) return { valid: false as const, reason: "hospital_not_found" };
  const user = hospital.users.find((entry) => entry.id === session.userId && entry.email === session.userEmail && entry.role === session.role);
  if (!user) return { valid: false as const, reason: "user_not_in_hospital" };
  if (destinationForUser(user) !== session.destination) return { valid: false as const, reason: "destination_mismatch" };
  return { valid: true as const, hospital, user };
}

export function isStage8Stage(value: string): value is Stage8Stage {
  return STAGE8_STAGE_ORDER.includes(value as Stage8Stage);
}

export function clinicalPattern(evidence: LocalLearningEvidence | EvidenceLineage | null) {
  if (!evidence) return "CKD + anticoagulant + NSAID";
  if ("risk_features" in evidence) return evidence.risk_features.join(" + ") || "CKD + anticoagulant + NSAID";
  const features = evidence.structured_pattern.risk_features;
  return Array.isArray(features) ? features.join(" + ") : "CKD + anticoagulant + NSAID";
}

export function transitionCopy(stage: Stage8Stage) {
  const copy: Record<Stage8Stage, string> = {
    access: "hospital selected, user/role selected",
    "hospital-a-doctor": "prescription reviewed, alert delivered, override recorded",
    pharmacy: "pharmacist hold applied, near miss recorded",
    "local-evidence": "local evidence created, identifiers excluded",
    federation: "dataset manifest updated, local training completed, model version created",
    "hospital-b": "similar pattern evaluated locally, federated signal displayed, counterfactual applied",
    sentinel: "verified replay shows quarantine, effective weight 0, and site fallback",
  };
  return copy[stage];
}

export function resetStage8Target(): Stage8Stage {
  return "access";
}

export function motionClass(prefersReducedMotion: boolean) {
  return prefersReducedMotion ? "motion-reduce:transition-none" : "transition-all";
}

export function retryLabel(error: string | null) {
  return error ? "Retry current step" : "Continue";
}
