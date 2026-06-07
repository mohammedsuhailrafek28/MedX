import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getJson,
  medxApi,
  apiStatusLabel,
  toMissionControlSummaryCards,
  withApiFallback,
  type ApiMissionControlSummary
} from "./api";

test("getJson returns typed data on API success", async () => {
  const fetcher = async () =>
    new Response(JSON.stringify({ status: "ok", service: "medx-platform-api", claimBoundary: "demo" }), {
      status: 200,
      statusText: "OK",
      headers: { "content-type": "application/json" }
    });

  const body = await getJson<{ status: string }>("/health", { fetcher: fetcher as typeof fetch });

  assert.equal(body.status, "ok");
});

test("withApiFallback returns clear error object when API fails", async () => {
  const result = await withApiFallback(
    () =>
      medxApi.workspaces({
        fetcher: (async () => new Response("nope", { status: 503, statusText: "Unavailable" })) as typeof fetch
      }),
    [{ slug: "fallback", name: "Fallback", status: "Demo", description: "Local fallback" } as never]
  );

  assert.equal(result.status, "fallback");
  assert.equal(result.data[0].slug, "fallback");
  assert.equal(result.error?.code, "HTTP_ERROR");
  assert.equal(result.error?.status, 503);
});

test("withApiFallback handles API timeout", async () => {
  const fetcher = ((_: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("aborted", "AbortError"));
      });
    })) as typeof fetch;

  const result = await withApiFallback(() => getJson("/slow", { fetcher, timeoutMs: 1 }), { ok: false });

  assert.equal(result.status, "fallback");
  assert.equal(result.data.ok, false);
  assert.equal(result.error?.code, "TIMEOUT");
});

test("toMissionControlSummaryCards transforms summary metrics", () => {
  const summary: ApiMissionControlSummary = {
    activeInstitutions: 12,
    collaborativeWorkspaces: 4,
    sharedModels: 4,
    evidenceReports: 22,
    modelsUnderMonitoring: 4,
    privacyStatus: "High",
    stableModels: 0,
    modelsNeedingReview: 2,
    driftSignalsDetected: 12,
    claimBoundary: "Research prototype only."
  };

  assert.deepEqual(toMissionControlSummaryCards(summary), [
    ["Active institutions", "12"],
    ["Collaborative workspaces", "4"],
    ["Shared models", "4"],
    ["Evidence reports", "22"],
    ["Models under monitoring", "4"],
    ["Privacy status", "High"]
  ]);
});

test("model fallback behavior preserves static local data", async () => {
  const result = await withApiFallback(
    () =>
      medxApi.models({
        fetcher: (async () => {
          throw new Error("offline");
        }) as typeof fetch
      }),
    [{ slug: "local-model", name: "Local Model", status: "Healthy" } as never]
  );

  assert.equal(result.status, "fallback");
  assert.equal(result.data[0].slug, "local-model");
  assert.equal(result.error?.code, "NETWORK_ERROR");
});

test("new product surface helpers return API success data", async () => {
  const fetcher = async () =>
    new Response(JSON.stringify([{ name: "Shared study", partners: "3", purpose: "Review", evidence: "Available" }]), {
      status: 200,
      statusText: "OK",
      headers: { "content-type": "application/json" }
    });

  const collaborations = await medxApi.collaborations({ fetcher: fetcher as typeof fetch });

  assert.equal(collaborations[0].name, "Shared study");
});

test("product surface fallback preserves static local data", async () => {
  const result = await withApiFallback(
    () =>
      medxApi.privacyCenter({
        fetcher: (async () => new Response("missing", { status: 500, statusText: "Server Error" })) as typeof fetch
      }),
    {
      overview: [{ label: "Raw data movement", value: "None" }],
      budget: { label: "Privacy Budget", status: "Protected", epsilon: "unavailable", explanation: "fallback" },
      dataMovementSteps: [],
      trustControls: [],
      claimBoundaries: ["Not diagnostic software"]
    }
  );

  assert.equal(result.status, "fallback");
  assert.equal(result.data.overview[0].value, "None");
  assert.equal(result.error?.code, "HTTP_ERROR");
});

test("missing model surface fallback keeps local model page renderable", async () => {
  const result = await withApiFallback(
    () =>
      medxApi.modelHealth("not-real", {
        fetcher: (async () => new Response("missing", { status: 404, statusText: "Not Found" })) as typeof fetch
      }),
    {
      slug: "pneumonia-detection-v1-4",
      modelName: "Pneumonia Detection v1.4",
      monitoringDemo: {
        status: "Monitoring",
        overallHealth: "Stable with warnings",
        lastChecked: "Demo timestamp",
        healthStatus: "Monitoring",
        driftSignals: [],
        institutionDrift: [],
        timeline: [],
        suggestedActions: []
      },
      claimBoundaries: ["Not live clinical monitoring"]
    }
  );

  assert.equal(result.status, "fallback");
  assert.equal(result.data.modelName, "Pneumonia Detection v1.4");
  assert.equal(apiStatusLabel(result.status), "Using local fallback data");
});
