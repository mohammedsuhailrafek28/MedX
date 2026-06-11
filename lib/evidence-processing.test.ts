import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeEvidenceSignals,
  generateEvidenceActionPlan,
  parseEvidenceContent
} from "./evidence-processing";

const sample = `
ChestMNIST benchmark
Seeds: 42, 123, 2026
Failures: 0 failures
F1: 0.033
ROC-AUC: 0.629
Accuracy: 0.743
Differential Privacy and epsilon 4.2559
Grad-CAM explainability
Calibration limitations documented and threshold analysis required
Not clinical validation. Not diagnostic software. Not HIPAA/GDPR certified.
`;

test("parseEvidenceContent extracts metrics and benchmark signals", () => {
  const signals = parseEvidenceContent(sample, "report.md");

  assert.equal(signals.benchmarkDetected, true);
  assert.deepEqual(signals.seeds, [42, 123, 2026]);
  assert.equal(signals.metrics.f1[0], 0.033);
  assert.equal(signals.metrics.roc_auc[0], 0.629);
});

test("parseEvidenceContent detects privacy explainability and calibration limitations", () => {
  const signals = parseEvidenceContent(sample, "report.md");

  assert.ok(signals.privacySignals.includes("Differential Privacy"));
  assert.ok(signals.explainabilitySignals.includes("Grad-CAM"));
  assert.ok(signals.calibrationSignals.includes("calibration limitations"));
});

test("analyzeEvidenceSignals creates bounded deterministic review", () => {
  const review = analyzeEvidenceSignals(parseEvidenceContent(sample, "report.md"));

  assert.equal(review.evidenceStrength, "Strong");
  assert.equal(review.privacyStatus, "Protected");
  assert.equal(review.deploymentReadiness, "Research Only");
  assert.ok(review.confidence <= 90);
});

test("generateEvidenceActionPlan creates calibration and validation tasks", () => {
  const review = analyzeEvidenceSignals(parseEvidenceContent(sample, "report.md"));
  const plan = generateEvidenceActionPlan(review);

  assert.ok(plan.some((task) => task.title === "External Validation"));
  assert.ok(plan.some((task) => task.title === "Calibration Study"));
});
