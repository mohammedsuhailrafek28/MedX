import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildMissionControlSummary,
  buildModelHealthSummary,
  classifyDriftSeverity,
  getExplainabilityDemo,
  getModel,
  getMonitoringDemo,
  hospitalAdminFlow,
  privacyBudget,
  privacyClaimBoundaries,
  privacyOverview,
  researcherFlow,
  screenshotPlaceholders,
  trustControls
} from "./product-platform";

test("privacy center data model keeps trust signals plain and bounded", () => {
  assert.deepEqual(privacyOverview[0], ["Privacy Strength", "High"]);
  assert.ok(privacyOverview.some(([label, value]) => label === "Raw data movement" && value === "None"));
  assert.ok(
    privacyOverview.some(([label, value]) => label === "Compliance status" && value === "Gap-tracked, not certified")
  );
  assert.equal(privacyBudget.status, "Protected");
  assert.match(privacyBudget.explanation, /not a medical compliance claim/i);
});

test("privacy center trust controls include local data and documented gaps", () => {
  assert.ok(trustControls.includes("Data stays local"));
  assert.ok(trustControls.includes("Compliance gaps documented"));
  assert.ok(privacyClaimBoundaries.includes("Not HIPAA/GDPR certified"));
  assert.ok(privacyClaimBoundaries.includes("Not diagnostic software"));
});

test("explainability demo is available for model detail routes", () => {
  const model = getModel("pneumonia-detection-v1-4");
  const demo = getExplainabilityDemo("pneumonia-detection-v1-4");

  assert.equal(model?.name, "Pneumonia Detection v1.4");
  assert.equal(demo?.prediction, "Pneumonia signal detected");
  assert.equal(demo?.confidence, "91%");
  assert.equal(demo?.status, "Demonstration only");
});

test("missing model lookup returns undefined for fallback routes", () => {
  assert.equal(getModel("unknown-model"), undefined);
  assert.equal(getExplainabilityDemo("unknown-model"), undefined);
});

test("explainability model data preserves human review boundaries", () => {
  const demo = getExplainabilityDemo("pneumonia-detection-v1-4");

  assert.equal(demo?.evidenceReport, "ChestMNIST benchmark evidence available");
  assert.equal(demo?.privacyStatus, "High privacy strength");
});

test("monitoring demo is available for model health routes", () => {
  const monitoring = getMonitoringDemo("pneumonia-detection-v1-4");

  assert.equal(monitoring?.status, "Monitoring");
  assert.equal(monitoring?.overallHealth, "Stable with warnings");
  assert.ok(monitoring?.driftSignals.includes("Data distribution shift"));
  assert.equal(monitoring?.institutionDrift.length, 4);
});

test("missing monitoring lookup returns undefined for fallback routes", () => {
  assert.equal(getMonitoringDemo("unknown-model"), undefined);
});

test("classifyDriftSeverity maps drift percentages to product severities", () => {
  assert.equal(classifyDriftSeverity(4), "Low");
  assert.equal(classifyDriftSeverity(12), "Moderate");
  assert.equal(classifyDriftSeverity(20), "High");
});

test("model health summary has a safe fallback for empty model lists", () => {
  const summary = buildModelHealthSummary([]);

  assert.equal(summary.modelsMonitored, 0);
  assert.equal(summary.modelsStable, 0);
  assert.equal(summary.modelsNeedingReview, 0);
  assert.equal(summary.driftSignalsDetected, 0);
});

test("mission control summary unifies workspaces models evidence and monitoring", () => {
  const summary = buildMissionControlSummary();

  assert.equal(summary.collaborativeWorkspaces, 4);
  assert.equal(summary.activeInstitutions, 12);
  assert.equal(summary.sharedModels, 4);
  assert.equal(summary.evidenceReports, 22);
  assert.equal(summary.privacyStatus, "High");
  assert.equal(summary.modelsUnderMonitoring, 4);
});

test("mission control summary has an unavailable fallback without demo data", () => {
  const summary = buildMissionControlSummary([], []);

  assert.equal(summary.activeInstitutions, 0);
  assert.equal(summary.collaborativeWorkspaces, 0);
  assert.equal(summary.sharedModels, 0);
  assert.equal(summary.evidenceReports, 0);
  assert.equal(summary.modelsUnderMonitoring, 0);
  assert.equal(summary.privacyStatus, "Unavailable");
});

test("workflow data describes the hospital admin and researcher journeys", () => {
  assert.deepEqual(hospitalAdminFlow, [
    "Create Workspace",
    "Invite Institutions",
    "Attach Models",
    "Review Privacy + Evidence",
    "Monitor Model Health",
    "Generate Reports"
  ]);
  assert.equal(researcherFlow[0], "Research Hub");
  assert.equal(researcherFlow.at(-1), "Documentation");
});

test("screenshot placeholders cover the presentation routes", () => {
  assert.ok(screenshotPlaceholders.includes("Landing"));
  assert.ok(screenshotPlaceholders.includes("Mission Control"));
  assert.ok(screenshotPlaceholders.includes("Research Hub"));
});
