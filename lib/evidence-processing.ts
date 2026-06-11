export type ParsedEvidenceSignals = {
  metrics: Record<string, number[]>;
  seeds: number[];
  failures: string[];
  datasetSignals: string[];
  benchmarkDetected: boolean;
  privacySignals: string[];
  explainabilitySignals: string[];
  calibrationSignals: string[];
  limitationSignals: string[];
  readinessSignals: string[];
};

export type EvidenceReviewResult = {
  evidenceStrength: "Strong" | "Moderate" | "Weak";
  privacyStatus: "Protected" | "Partial" | "Missing";
  explainabilityStatus: "Available" | "Planned" | "Missing";
  calibrationStatus: "Complete" | "Incomplete" | "Missing";
  clinicalValidationStatus: "Not Established" | "Unknown";
  deploymentReadiness: "Research Only" | "Review Required";
  recommendation: string;
  confidence: number;
};

export type ActionPlanTask = {
  priority: number;
  severity: "Critical" | "High" | "Medium" | "Low";
  title: string;
  reason: string;
  recommendedAction: string;
  expectedOutcome: string;
};

const metricPatterns: Record<string, RegExp> = {
  accuracy: /accuracy[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  precision: /precision[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  recall: /recall[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  f1: /\bf1\b[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  rocAuc: /roc[- ]?auc[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  loss: /loss[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  epsilon: /epsilon[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi,
  threshold: /threshold[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/gi
};

export function parseEvidenceContent(content: string, filename = "artifact.txt"): ParsedEvidenceSignals {
  if (!content.trim()) {
    throw new Error("Cannot analyze an empty artifact.");
  }

  const lower = content.toLowerCase();
  const signals: ParsedEvidenceSignals = {
    metrics: {},
    seeds: [],
    failures: [],
    datasetSignals: [],
    benchmarkDetected: false,
    privacySignals: [],
    explainabilitySignals: [],
    calibrationSignals: [],
    limitationSignals: [],
    readinessSignals: []
  };

  Object.entries(metricPatterns).forEach(([metric, pattern]) => {
    for (const match of content.matchAll(pattern)) {
      const value = Number.parseFloat(match[1]);
      if (!Number.isNaN(value)) {
        const key = metric === "rocAuc" ? "roc_auc" : metric;
        signals.metrics[key] = [...(signals.metrics[key] ?? []), value];
      }
    }
  });

  for (const match of content.matchAll(/\b(42|123|2026)\b/g)) {
    signals.seeds.push(Number.parseInt(match[1], 10));
  }
  signals.seeds = Array.from(new Set(signals.seeds)).sort((a, b) => a - b);

  if (lower.includes("chestmnist")) signals.datasetSignals.push("ChestMNIST");
  if (lower.includes("benchmark")) signals.benchmarkDetected = true;
  if ((lower.includes("failure") || lower.includes("failed")) && !lower.includes("0 failures") && !lower.includes("zero failures")) {
    signals.failures.push("Failure language detected");
  }

  addSignal(lower, signals.privacySignals, "Differential Privacy", ["differential privacy"]);
  addSignal(lower, signals.privacySignals, "privacy budget", ["privacy budget"]);
  addSignal(lower, signals.privacySignals, "epsilon", ["epsilon"]);
  addSignal(lower, signals.privacySignals, "federated learning", ["federated learning"]);
  addSignal(lower, signals.privacySignals, "no raw data movement", ["no raw data movement", "raw data movement: none"]);
  addSignal(lower, signals.privacySignals, "patient data remains local", ["patient data remains", "data remains inside"]);

  addSignal(lower, signals.explainabilitySignals, "Grad-CAM", ["grad-cam", "grad cam"]);
  addSignal(lower, signals.explainabilitySignals, "SHAP", ["shap"]);
  addSignal(lower, signals.explainabilitySignals, "heatmap", ["heatmap"]);
  addSignal(lower, signals.explainabilitySignals, "explainability", ["explainability", "explainable"]);

  addSignal(lower, signals.calibrationSignals, "calibration", ["calibration"]);
  addSignal(lower, signals.calibrationSignals, "threshold analysis", ["threshold analysis", "threshold-sensitive"]);
  addSignal(lower, signals.calibrationSignals, "calibration limitations", ["calibration limitations", "not persisted"]);

  addSignal(lower, signals.readinessSignals, "not clinical validation", ["not clinical validation", "clinical validation is not complete"]);
  addSignal(lower, signals.readinessSignals, "not diagnostic software", ["not diagnostic software"]);
  addSignal(lower, signals.readinessSignals, "not HIPAA/GDPR certified", ["not hipaa", "not gdpr", "not hipaa/gdpr"]);
  addSignal(lower, signals.readinessSignals, "gap analysis", ["gap analysis"]);
  addSignal(lower, signals.readinessSignals, "deployment not ready", ["deployment not ready", "not ready for deployment"]);

  if (lower.includes("limitation") || lower.includes("gap") || lower.includes("unavailable")) {
    signals.limitationSignals.push("Limitations or gaps documented");
  }

  if (filename.endsWith(".csv")) parseCsvMetrics(content, signals);
  if (filename.endsWith(".json")) parseJsonMetrics(content, signals);

  return signals;
}

export function analyzeEvidenceSignals(signals: ParsedEvidenceSignals): EvidenceReviewResult {
  const hasMetrics = Object.values(signals.metrics).some((values) => values.length > 0);
  const strongEvidence = signals.benchmarkDetected && hasMetrics && signals.seeds.length >= 3 && signals.failures.length === 0;
  const evidenceStrength = strongEvidence ? "Strong" : hasMetrics ? "Moderate" : "Weak";
  const privacyStatus = signals.privacySignals.some((signal) =>
    ["Differential Privacy", "epsilon", "federated learning"].includes(signal)
  )
    ? "Protected"
    : signals.privacySignals.length
      ? "Partial"
      : "Missing";
  const explainabilityStatus = signals.explainabilitySignals.some((signal) => ["Grad-CAM", "SHAP"].includes(signal))
    ? "Available"
    : signals.explainabilitySignals.length
      ? "Planned"
      : "Missing";
  const calibrationStatus =
    signals.calibrationSignals.includes("threshold analysis") && !signals.calibrationSignals.includes("calibration limitations")
      ? "Complete"
      : signals.calibrationSignals.length
        ? "Incomplete"
        : "Missing";
  const clinicalValidationStatus = signals.readinessSignals.length ? "Not Established" : "Unknown";
  const deploymentReadiness = clinicalValidationStatus === "Unknown" && evidenceStrength === "Strong" ? "Review Required" : "Research Only";

  let confidence = 60;
  if (evidenceStrength === "Strong") confidence += 12;
  if (evidenceStrength === "Moderate") confidence += 6;
  if (privacyStatus === "Protected") confidence += 6;
  if (privacyStatus === "Partial") confidence += 3;
  if (explainabilityStatus === "Available") confidence += 5;
  if (calibrationStatus !== "Missing") confidence += 4;
  if (clinicalValidationStatus === "Not Established") confidence -= 2;

  return {
    evidenceStrength,
    privacyStatus,
    explainabilityStatus,
    calibrationStatus,
    clinicalValidationStatus,
    deploymentReadiness,
    recommendation:
      "Evidence supports research review and institution collaboration. Clinical validation, compliance review, and deployment governance remain required before any clinical or production claim.",
    confidence: Math.min(90, Math.max(60, confidence))
  };
}

export function generateEvidenceActionPlan(review: EvidenceReviewResult): ActionPlanTask[] {
  const tasks: ActionPlanTask[] = [];
  const add = (task: Omit<ActionPlanTask, "priority">) => tasks.push({ ...task, priority: tasks.length + 1 });

  if (review.clinicalValidationStatus !== "Unknown") {
    add({
      severity: "Critical",
      title: "External Validation",
      reason: "Clinical readiness is not established.",
      recommendedAction: "Perform independent validation across multiple institutions.",
      expectedOutcome: "Increase confidence in generalization before readiness claims."
    });
  }
  if (review.calibrationStatus !== "Complete") {
    add({
      severity: "High",
      title: "Calibration Study",
      reason: "Prediction thresholds or calibration evidence are incomplete.",
      recommendedAction: "Run calibration and threshold analysis with persisted probabilities.",
      expectedOutcome: "Improve reliability and interpretability of model decisions."
    });
  }
  if (review.privacyStatus !== "Protected") {
    add({
      severity: "High",
      title: "Privacy Audit",
      reason: "Privacy evidence is partial or missing.",
      recommendedAction: "Document privacy workflow, audit trail, and raw-data movement controls.",
      expectedOutcome: "Increase governance transparency."
    });
  }
  if (review.explainabilityStatus !== "Available") {
    add({
      severity: "Medium",
      title: "Explainability Review",
      reason: "Explainability artifacts are not fully available.",
      recommendedAction: "Attach explanation evidence and human-review notes.",
      expectedOutcome: "Support technical review and error analysis."
    });
  }
  add({
    severity: "Medium",
    title: "Compliance Gap Review",
    reason: "HIPAA/GDPR certification and deployment approvals are not established.",
    recommendedAction: "Maintain explicit clinical, compliance, and deployment boundaries.",
    expectedOutcome: "Prevent unsupported production or clinical claims."
  });
  add({
    severity: "Low",
    title: "Evidence Package Export",
    reason: "Evidence should remain inspectable by administrators, researchers, and reviewers.",
    recommendedAction: "Export the artifact, evidence review, and action plan as a review package.",
    expectedOutcome: "Improve reproducibility and stakeholder review."
  });

  return tasks;
}

function addSignal(text: string, target: string[], label: string, needles: string[]) {
  if (needles.some((needle) => text.includes(needle)) && !target.includes(label)) {
    target.push(label);
  }
}

function parseCsvMetrics(content: string, signals: ParsedEvidenceSignals) {
  const [headerLine, ...rows] = content.trim().split(/\r?\n/);
  const headers = headerLine.split(",").map((header) => header.trim().toLowerCase());
  rows.forEach((row) => {
    row.split(",").forEach((value, index) => {
      const metric = headers[index];
      const parsed = Number.parseFloat(value);
      if (!Number.isNaN(parsed) && ["accuracy", "precision", "recall", "f1", "roc_auc", "loss", "epsilon"].includes(metric)) {
        signals.metrics[metric] = [...(signals.metrics[metric] ?? []), parsed];
      }
    });
  });
}

function parseJsonMetrics(content: string, signals: ParsedEvidenceSignals) {
  try {
    const payload = JSON.stringify(JSON.parse(content));
    Object.entries(metricPatterns).forEach(([metric, pattern]) => {
      for (const match of payload.matchAll(pattern)) {
        const value = Number.parseFloat(match[1]);
        if (!Number.isNaN(value)) {
          const key = metric === "rocAuc" ? "roc_auc" : metric;
          signals.metrics[key] = [...(signals.metrics[key] ?? []), value];
        }
      }
    });
  } catch {
    signals.failures.push("Malformed JSON content");
  }
}
