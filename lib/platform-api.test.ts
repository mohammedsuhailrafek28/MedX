import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFallbackLiveSummary,
  buildResearchModelPayload,
  buildWorkspacePayload,
  mapApiModel,
  mergeLiveModels,
  mergeLiveWorkspaces,
  type ApiHealthcareModel,
  type ApiWorkspace,
} from "@/lib/platform-api";
import { models, workspaces } from "@/lib/product-platform";

test("buildResearchModelPayload maps wizard choices into a backend payload", () => {
    const payload = buildResearchModelPayload({
      modality: "Chest X-Ray",
      collaboration: "Multi Institution",
      privacy: "Standard Federated Learning",
      explainability: ["Grad-CAM", "SHAP"],
      workspace: "apollo",
    });

  assert.equal(payload.slug, "pneumonia-detection-v1-5");
  assert.equal(payload.workspace_slug, "apollo");
  assert.equal(payload.privacy_status, "Standard Federated Learning");
  assert.equal(payload.explainability_status, "Grad-CAM + SHAP");
  assert.equal(payload.collaboration_type, "Multi Institution");
  assert.equal(payload.confidence, 72);
});

test("buildWorkspacePayload creates a safe slugged workspace payload", () => {
  const payload = buildWorkspacePayload({
    name: "New Hospital Network",
    organizationType: "Hospital Network",
    description: "Demo workspace",
    privacyStatus: "Patient data remains local",
  });

  assert.equal(payload.slug, "new-hospital-network");
  assert.equal(payload.organization_type, "Hospital Network");
  assert.equal(payload.privacy_status, "Patient data remains local");
});

test("mapApiModel converts live records into registry cards", () => {
  const model = mapApiModel(apiModel({ slug: "new-live-model", name: "New Live Model" }));

  assert.equal(model.slug, "new-live-model");
  assert.equal(model.evidence, "Pending");
  assert.equal(model.privacyStrength, "Standard Federated Learning");
  assert.equal(model.qualityScore, "72%");
});

test("mergeLiveModels prefers live records while keeping static fallback models", () => {
  const merged = mergeLiveModels([apiModel({ slug: "pneumonia-detection-v1-4" })], models);

  assert.equal(merged[0].slug, "pneumonia-detection-v1-4");
  assert.equal(merged.some((model) => model.slug === "chest-xray-foundation-model"), true);
});

test("mergeLiveWorkspaces prefers live records while keeping static fallback workspaces", () => {
  const merged = mergeLiveWorkspaces([apiWorkspace({ slug: "apollo", name: "Apollo Collaborative Network" })], workspaces);

  assert.equal(merged[0].name, "Apollo Collaborative Network");
  assert.equal(merged.some((workspace) => workspace.slug === "fortis-network"), true);
});

test("buildFallbackLiveSummary returns safe local Mission Control data", () => {
  const summary = buildFallbackLiveSummary();

  assert.equal(summary.workspaces > 0, true);
  assert.equal(summary.models > 0, true);
  assert.equal(summary.latest_audit[0], "Local fallback data loaded");
});

function apiModel(overrides: Partial<ApiHealthcareModel> = {}): ApiHealthcareModel {
  return {
    id: 1,
    slug: "pneumonia-detection-v1-5",
    name: "Pneumonia Detection",
    version: "v1.5",
    modality: "Chest X-Ray",
    collaboration_type: "Multi Institution",
    workspace_id: 1,
    status: "Experimental",
    evidence_status: "Pending",
    explainability_status: "Grad-CAM + SHAP",
    privacy_status: "Standard Federated Learning",
    monitoring_status: "Healthy",
    confidence: 72,
    created_at: "2026-06-12T00:00:00Z",
    ...overrides,
  };
}

function apiWorkspace(overrides: Partial<ApiWorkspace> = {}): ApiWorkspace {
  return {
    id: 1,
    slug: "apollo",
    name: "Apollo Collaborative Network",
    organization_type: "Hospital Network",
    description: "Live backend workspace",
    status: "Active",
    privacy_status: "Patient data remains local",
    evidence_count: 6,
    model_count: 2,
    created_at: "2026-06-12T00:00:00Z",
    ...overrides,
  };
}
