import test from "node:test";
import assert from "node:assert/strict";
import {
  actionCounts,
  aggregationOutcomeLabel,
  buildRoundPerformance,
  comparisonFromProof,
  createFederationApi,
  falseNegativeReduction,
  hospitalCode,
  lifecycleBadgeTone,
  lifecycleStatus,
  metricValue,
  nestedMetricValue,
  resolveFederationAdmin,
  type FederationExperimentDetail,
  type FederationPrototypeContext,
  type SentinelClientAssessment,
  type SentinelCompareResponse,
  type SentinelComparisonProof,
  type SentinelRunDetail,
} from "@/lib/federation-api";

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const context: FederationPrototypeContext = {
  admin_header_name: "X-Federation-Admin-Id",
  recommended_admin_id_env_var: "NEXT_PUBLIC_MEDX_FEDERATION_ADMIN_ID",
  flower_version: "1.8.0",
  execution_mode: "local",
  ray_required: false,
  prototype_label: "Prototype",
  limitations: ["No DP"],
  admins: [
    { id: 1, name: "Fallback", email: "fallback@medx-demo.local", hospital_id: 1 },
    { id: 42, name: "Nisha Varadan", email: "federation.admin@medx-demo.local", hospital_id: 1 },
  ],
};

const detail = {
  experiment: {
    id: 9,
    name: "Poisoning protected",
    scenario: "poisoning",
    status: "COMPLETED",
    flower_version: "1.8.0",
    model_type: "logistic",
    feature_schema_version: "medx-v1",
    deterministic_seed: 20260807,
    dataset_manifest_hash: "abc",
    configured_rounds: 3,
    current_round: 3,
    prototype_label: "Prototype",
    failure_message: null,
    started_at: null,
    completed_at: null,
    created_at: "2026-08-10T00:00:00",
  },
  datasets: [
    {
      hospital_id: 7,
      hospital_code: "MEDX-REN-002",
      hospital_name: "Renal Institute",
      deterministic_seed: 20260807,
      schema_version: "medx-v1",
      dataset_manifest_hash: "ren",
      workflow_derived_count: 9,
      synthetic_count: 170,
      total_count: 179,
      positive_rate: 0.54,
      missing_evidence_rate: 0.22,
      train_count: 150,
      validation_count: 29,
      class_distribution: { positive: 96, negative: 83 },
      source_breakdown: { workflow_derived: 9, deterministic_synthetic: 170 },
    },
  ],
  rounds: [
    {
      id: 1,
      experiment_id: 9,
      round_number: 1,
      participating_client_count: 3,
      aggregated_metrics: { macro_f1: 0.42, macro_recall: 0.48, macro_false_negative_count: 12 },
      global_parameter_hash: "h1",
      model_weights_hash: "w1",
      artifact_hash: "a1",
      status: "COMPLETED",
      duration_seconds: 1.1,
      started_at: null,
      completed_at: null,
      created_at: "2026-08-10T00:00:00",
    },
  ],
  client_results: [],
  model_versions: [],
  events: [],
  participating_hospitals: [7],
  limitations: [],
  round0_global_metrics: { "MEDX-REN-002": { f1: 0.38, recall: 0.47, false_negative_count: 13 } },
  isolated_local_metrics: { "MEDX-REN-002": { f1: 0.62, recall: 0.71, false_negative_count: 2 } },
  final_global_metrics: { "MEDX-REN-002": { f1: 0.45, recall: 0.48, false_negative_count: 6 } },
  macro_round0_global_metrics: { macro: { f1: 0.38, recall: 0.47, false_negative_count: 13 } },
  macro_isolated_local_metrics: { macro: { f1: 0.6, recall: 0.7, false_negative_count: 6 } },
  macro_final_global_metrics: { macro: { f1: 0.45, recall: 0.48, false_negative_count: 12 } },
  final_model_weights_hash: "final",
  final_artifact_hash: "artifact",
  final_artifact_path: "path",
} satisfies FederationExperimentDetail;

test("resolveFederationAdmin prefers the seeded federation admin without hardcoded numeric IDs", () => {
  assert.equal(resolveFederationAdmin(context)?.id, 42);
});

test("createFederationApi sends prototype authorization headers and parses Sentinel comparison", async () => {
  const calls: Array<{ url: string; admin: string | null }> = [];
  const api = createFederationApi(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof Request ? input.url : input.toString();
    const headers = init?.headers instanceof Headers ? init.headers : new Headers(init?.headers);
    calls.push({ url, admin: headers.get("X-Federation-Admin-Id") });
    if (url.includes("/prototype-context")) return jsonResponse(context);
    if (url.includes("/experiments/compare")) {
      return jsonResponse({
        scenario: "poisoning",
        seed: 20260807,
        rounds: 3,
        baseline_experiment_id: 8,
        sentinel_experiment_id: 9,
        sentinel_run_id: 11,
        baseline_metrics: { macro: { f1: 0.09, recall: 0.16, false_negative_count: 20 } },
        sentinel_metrics: { macro: { f1: 0.45, recall: 0.48, false_negative_count: 12 } },
        client_actions: [{ hospital_id: 7, hospital_code: "MEDX-REN-002", round_number: 3, trust_score: 20, action: "QUARANTINE", multiplier: 0, effective_weight: 0, flags: ["severe_peer_norm_deviation"] }],
        site_safety_recommendations: [],
        baseline_model_hash: "base",
        protected_model_hash: "protected",
        false_negative_comparison: { baseline: 20, sentinel: 12 },
        limitations: ["Synthetic"],
      } satisfies SentinelCompareResponse);
    }
    return jsonResponse({});
  });

  const loadedContext = await api.getFederationContext();
  const admin = resolveFederationAdmin(loadedContext);
  assert.equal(admin?.id, 42);
  const comparison = await api.compareSentinel(admin!.id, { scenario: "poisoning", rounds: 3, seed: 20260807, name: "test" });
  assert.equal(comparison.sentinel_run_id, 11);
  assert.equal(comparison.client_actions[0].hospital_code, "MEDX-REN-002");
  assert.equal(calls.at(-1)?.admin, "42");
});

test("round chart transformation preserves backend round 0 and round metrics", () => {
  assert.deepEqual(buildRoundPerformance(detail), [
    { round: 0, f1: 0.38, recall: 0.47, falseNegatives: 13 },
    { round: 1, f1: 0.42, recall: 0.48, falseNegatives: 12 },
  ]);
});

test("round chart transformation reads nested persisted validation metrics without false zeros", () => {
  const nestedDetail: FederationExperimentDetail = {
    ...detail,
    rounds: [
      {
        ...detail.rounds[0],
        aggregated_metrics: {
          macro_validation_metrics: {
            f1: 0.45196078431372544,
            recall: 0.4794372294372294,
            false_negative_count: 12,
          },
        },
      },
    ],
  };
  assert.deepEqual(buildRoundPerformance(nestedDetail), [
    { round: 0, f1: 0.38, recall: 0.47, falseNegatives: 13 },
    { round: 1, f1: 0.45196078431372544, recall: 0.4794372294372294, falseNegatives: 12 },
  ]);
  assert.equal(metricValue({}, "false_negative_count"), null);
  assert.equal(nestedMetricValue(nestedDetail.rounds[0].aggregated_metrics, "macro_false_negative_count"), 12);
});

test("FedAvg versus Sentinel false-negative difference is calculated from backend values", () => {
  const comparison = {
    false_negative_comparison: { baseline: 20, sentinel: 12 },
  } as SentinelCompareResponse;
  assert.equal(falseNegativeReduction(comparison), 8);
});

test("trust actions and site safety stay separate in frontend helpers", () => {
  const assessments = [
    { aggregation_action: "ACCEPT" },
    { aggregation_action: "DOWNWEIGHT" },
    { aggregation_action: "QUARANTINE" },
  ] as SentinelClientAssessment[];
  assert.deepEqual(actionCounts(assessments), { accepted: 1, downweighted: 1, quarantined: 1 });
  assert.equal(hospitalCode(detail, 7), "MEDX-REN-002");
});

test("saved verified proof converts to comparison without frontend-generated metrics", () => {
  const proof = {
    id: 5,
    scenario: "poisoning",
    deterministic_seed: 20260807,
    round_count: 3,
    dataset_manifest_hash: "manifest",
    feature_schema_version: "medx-v1",
    model_type: "logistic",
    baseline_experiment_id: 1,
    sentinel_experiment_id: 2,
    sentinel_run_id: 3,
    baseline_model_hash: "baseline",
    protected_model_hash: "protected",
    baseline_metrics: { macro: { f1: 0.1, recall: 0.2, false_negative_count: 20 } },
    sentinel_metrics: { macro: { f1: 0.4, recall: 0.5, false_negative_count: 12 } },
    client_actions: [{ hospital_id: 7, hospital_code: "MEDX-REN-002", round_number: 3, trust_score: 20, action: "QUARANTINE", multiplier: 0, effective_weight: 0, flags: [] }],
    site_recommendations: [],
    verification_status: "VERIFIED",
    verification_summary: { dataset_manifest_match: true },
    limitations: ["Synthetic"],
    created_at: "2026-08-10T00:00:00",
  } satisfies SentinelComparisonProof;

  const comparison = comparisonFromProof(proof);
  assert.equal(comparison.false_negative_comparison.baseline, 20);
  assert.equal(comparison.false_negative_comparison.sentinel, 12);
  assert.equal(comparison.client_actions[0].effective_weight, 0);
});

function sentinelRunDetail(overrides: { safe_round_outcome: string; aggregation_action: "ACCEPT" | "DOWNWEIGHT" | "QUARANTINE" }): SentinelRunDetail {
  return {
    run: {
      id: 21,
      experiment_id: 14,
      round_number: 3,
      policy_version: "sentinel-policy-v1",
      scenario: "poisoning",
      status: "COMPLETED",
      previous_global_model_hash: "prev",
      aggregated_model_hash: "agg",
      safe_round_outcome: overrides.safe_round_outcome,
      failure_reason: null,
      started_at: null,
      completed_at: null,
      created_at: "2026-08-15T00:00:00",
    },
    client_assessments: [
      {
        id: 62,
        run_id: 21,
        experiment_id: 14,
        round_number: 3,
        hospital_id: 2,
        integrity_status: "PASSED",
        update_trust_score: 25.7,
        aggregation_action: overrides.aggregation_action,
        original_sample_weight: 123,
        trust_multiplier: overrides.aggregation_action === "QUARANTINE" ? 0 : 0.5,
        effective_aggregation_weight: overrides.aggregation_action === "QUARANTINE" ? 0 : 62,
        signal_summaries: {},
        flags: [],
        explanation: "test",
        parameter_hash: "hash",
        update_norm: 0.5,
        policy_version: "sentinel-policy-v1",
        created_at: "2026-08-15T00:00:00",
      },
    ],
    site_assessments: [],
    events: [],
  };
}

test("aggregationOutcomeLabel reconciles a quarantined contribution with an allowed round outcome", () => {
  const run = sentinelRunDetail({ safe_round_outcome: "AGGREGATION_ALLOWED", aggregation_action: "QUARANTINE" });
  assert.equal(aggregationOutcomeLabel(run), "Aggregation allowed after excluding the quarantined contribution.");
});

test("aggregationOutcomeLabel does not fabricate the reconciling sentence without a quarantined contribution", () => {
  const run = sentinelRunDetail({ safe_round_outcome: "AGGREGATION_ALLOWED", aggregation_action: "DOWNWEIGHT" });
  assert.equal(aggregationOutcomeLabel(run), "AGGREGATION ALLOWED");
});

test("aggregationOutcomeLabel reports missing state without a loaded run", () => {
  assert.equal(aggregationOutcomeLabel(null), "No Sentinel run loaded");
});

test("lifecycleStatus and lifecycleBadgeTone agree: completed experiments show a non-active historical badge", () => {
  const completedDetail: FederationExperimentDetail = { ...detail, experiment: { ...detail.experiment, status: "COMPLETED" } };
  const label = lifecycleStatus(completedDetail, "RUNNING", "FLOWER_SERVER_STARTED");
  assert.equal(label, "HISTORICAL_START");
  assert.equal(lifecycleBadgeTone(label), "neutral");
});

test("lifecycleStatus and lifecycleBadgeTone agree: a genuinely running experiment keeps the active badge", () => {
  const runningDetail: FederationExperimentDetail = { ...detail, experiment: { ...detail.experiment, status: "RUNNING" } };
  const label = lifecycleStatus(runningDetail, "RUNNING", "FLOWER_SERVER_STARTED");
  assert.equal(label, "RUNNING");
  assert.equal(lifecycleBadgeTone(label), "amber");
});

test("lifecycleBadgeTone keeps completed events mint", () => {
  assert.equal(lifecycleBadgeTone("COMPLETED"), "mint");
});
