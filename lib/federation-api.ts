import { MEDX_API_BASE } from "@/lib/clinical-api";

export class FederationApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "FederationApiError";
    this.status = status;
    this.detail = detail;
  }
}

export type FederationAdmin = {
  id: number;
  name: string;
  email: string;
  hospital_id: number;
};

export type FederationPrototypeContext = {
  admin_header_name: string;
  recommended_admin_id_env_var: string;
  flower_version: string;
  execution_mode: string;
  ray_required: boolean;
  admins: FederationAdmin[];
  prototype_label: string;
  limitations: string[];
};

export type SentinelPrototypeContext = {
  admin_header_name: string;
  recommended_admin_id_env_var: string;
  policy: Record<string, unknown>;
  supported_scenarios: string[];
  limitations: string[];
  admins: FederationAdmin[];
};

export type FederationExperiment = {
  id: number;
  name: string;
  scenario: string;
  status: "CREATED" | "RUNNING" | "COMPLETED" | "FAILED";
  flower_version: string;
  model_type: string;
  feature_schema_version: string;
  deterministic_seed: number;
  dataset_manifest_hash: string;
  configured_rounds: number;
  current_round: number;
  prototype_label: string;
  failure_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type FederationDataset = {
  hospital_id: number;
  hospital_code: string;
  hospital_name: string;
  deterministic_seed: number;
  schema_version: string;
  dataset_manifest_hash: string;
  workflow_derived_count: number;
  synthetic_count: number;
  total_count: number;
  positive_rate: number;
  missing_evidence_rate: number;
  train_count: number;
  validation_count: number;
  class_distribution: Record<string, number>;
  source_breakdown: Record<string, number>;
};

export type FederationRound = {
  id: number;
  experiment_id: number;
  round_number: number;
  participating_client_count: number;
  aggregated_metrics: Record<string, unknown>;
  global_parameter_hash: string;
  model_weights_hash: string;
  artifact_hash: string;
  status: string;
  duration_seconds: number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type FederationClientResult = {
  id: number;
  experiment_id: number;
  round_number: number;
  hospital_id: number;
  local_sample_count: number;
  workflow_derived_count: number;
  synthetic_count: number;
  positive_rate: number;
  missing_evidence_rate: number;
  evaluated_sample_count: number;
  feature_schema_version: string;
  dataset_manifest_hash: string;
  local_train_metrics: Record<string, unknown>;
  local_evaluation_metrics: Record<string, unknown>;
  class_distribution_summary: Record<string, unknown>;
  parameter_hash: string;
  update_norm: number;
  training_duration_seconds: number;
  status: string;
  failure_reason: string | null;
  created_at: string;
};

export type FederationModelVersion = {
  id: number;
  experiment_id: number;
  round_number: number;
  model_hash: string;
  model_weights_hash: string;
  artifact_hash: string;
  schema_version: string;
  artifact_path: string;
  evaluation_metrics: Record<string, unknown>;
  created_at: string;
};

export type FederationEvent = {
  id: number;
  experiment_id: number;
  round_number: number | null;
  hospital_id: number | null;
  event_type: string;
  status: string;
  title: string;
  detail: string;
  payload: Record<string, unknown>;
  created_at: string;
};

export type FederationExperimentDetail = {
  experiment: FederationExperiment;
  datasets: FederationDataset[];
  rounds: FederationRound[];
  client_results: FederationClientResult[];
  model_versions: FederationModelVersion[];
  events: FederationEvent[];
  participating_hospitals: number[];
  limitations: string[];
  round0_global_metrics: Record<string, Record<string, number>>;
  isolated_local_metrics: Record<string, Record<string, number>>;
  final_global_metrics: Record<string, Record<string, number>>;
  macro_round0_global_metrics: Record<string, Record<string, number>>;
  macro_isolated_local_metrics: Record<string, Record<string, number>>;
  macro_final_global_metrics: Record<string, Record<string, number>>;
  final_model_weights_hash: string;
  final_artifact_hash: string;
  final_artifact_path: string;
};

export type EvidenceLineage = {
  evidence_id: number;
  near_miss_id: number | null;
  hospital_id: number;
  hospital_code: string;
  state: string;
  dataset_manifest_hash: string;
  federation_experiment_id: number | null;
  client_result_id: number | null;
  model_version_id: number | null;
  model_weights_hash: string;
  audit_correlation_id: string;
  privacy_label: string;
  structured_pattern: Record<string, unknown>;
  patient_identifiers_excluded: boolean;
  created_at: string;
  updated_at: string;
};

export type FederationInferenceResponse = {
  receiving_hospital: Record<string, unknown>;
  prescription_id: number;
  model_version_id: number;
  model_weights_hash: string;
  artifact_hash: string;
  feature_schema_version: string;
  prototype_model_score: number;
  signal_band: string;
  model_provenance: Record<string, unknown>;
  lineage_summary: Record<string, unknown>;
  deterministic_safety_findings: Array<Record<string, unknown>>;
  counterfactual_results: Array<Record<string, unknown>>;
  limitations: string[];
  prototype_label: string;
};

export type SentinelRun = {
  id: number;
  experiment_id: number;
  round_number: number;
  policy_version: string;
  scenario: string;
  status: string;
  previous_global_model_hash: string;
  aggregated_model_hash: string;
  safe_round_outcome: string;
  failure_reason: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

export type SentinelClientAssessment = {
  id: number;
  run_id: number;
  experiment_id: number;
  round_number: number;
  hospital_id: number;
  integrity_status: string;
  update_trust_score: number;
  aggregation_action: "ACCEPT" | "DOWNWEIGHT" | "QUARANTINE";
  original_sample_weight: number;
  trust_multiplier: number;
  effective_aggregation_weight: number;
  signal_summaries: Record<string, unknown>;
  flags: string[];
  explanation: string;
  parameter_hash: string;
  update_norm: number;
  policy_version: string;
  created_at: string;
};

export type SentinelSiteAssessment = {
  id: number;
  run_id: number;
  experiment_id: number;
  round_number: number;
  hospital_id: number;
  site_safety_score: number;
  isolated_local_metrics: Record<string, unknown>;
  global_metrics: Record<string, unknown>;
  metric_deltas: Record<string, unknown>;
  false_negative_delta: number;
  deployment_recommendation: "ALLOW" | "FLAG_FOR_REVIEW" | "ABSTAIN_TO_LOCAL_FALLBACK";
  fallback_recommendation: string;
  flags: string[];
  explanation: string;
  policy_version: string;
  created_at: string;
};

export type SentinelEvent = {
  id: number;
  run_id: number;
  experiment_id: number;
  round_number: number | null;
  hospital_id: number | null;
  parent_event_id: number | null;
  agent_name: string;
  event_type: string;
  status: string;
  observation: string;
  decision: string;
  action: string;
  explanation: string;
  structured_evidence: Record<string, unknown>;
  created_at: string;
};

export type SentinelRunDetail = {
  run: SentinelRun;
  client_assessments: SentinelClientAssessment[];
  site_assessments: SentinelSiteAssessment[];
  events: SentinelEvent[];
};

export type HospitalTrustState = {
  id: number;
  hospital_id: number;
  rolling_trust_score: number;
  accepted_count: number;
  downweighted_count: number;
  quarantined_count: number;
  flagged_count: number;
  recent_signal_summary: Record<string, unknown>;
  last_decision: string;
  policy_version: string;
  updated_at: string;
  created_at: string;
};

export type SentinelCompareResponse = {
  scenario: string;
  seed: number;
  rounds: number;
  baseline_experiment_id: number;
  sentinel_experiment_id: number;
  sentinel_run_id: number;
  baseline_metrics: Record<string, Record<string, number>>;
  sentinel_metrics: Record<string, Record<string, number>>;
  client_actions: Array<{
    hospital_id: number;
    hospital_code?: string;
    round_number: number;
    trust_score: number;
    action: "ACCEPT" | "DOWNWEIGHT" | "QUARANTINE";
    multiplier: number;
    effective_weight: number;
    flags: string[];
  }>;
  site_safety_recommendations: Array<{
    hospital_id: number;
    hospital_code?: string;
    round_number: number;
    recommendation: "ALLOW" | "FLAG_FOR_REVIEW" | "ABSTAIN_TO_LOCAL_FALLBACK";
    fallback: string;
    flags: string[];
    metric_deltas: Record<string, unknown>;
  }>;
  baseline_model_hash: string;
  protected_model_hash: string;
  false_negative_comparison: { baseline: number; sentinel: number };
  limitations: string[];
};

export type SentinelComparisonProof = {
  id: number;
  scenario: string;
  deterministic_seed: number;
  round_count: number;
  dataset_manifest_hash: string;
  feature_schema_version: string;
  model_type: string;
  baseline_experiment_id: number;
  sentinel_experiment_id: number;
  sentinel_run_id: number;
  baseline_model_hash: string;
  protected_model_hash: string;
  baseline_metrics: Record<string, Record<string, number>>;
  sentinel_metrics: Record<string, Record<string, number>>;
  client_actions: SentinelCompareResponse["client_actions"];
  site_recommendations: SentinelCompareResponse["site_safety_recommendations"];
  verification_status: "VERIFIED" | "UNVERIFIED" | "FAILED";
  verification_summary: Record<string, unknown>;
  limitations: string[];
  created_at: string;
};

export type SentinelReplayResponse = {
  label: string;
  proof: SentinelComparisonProof;
  run: SentinelRunDetail;
};

type Fetcher = typeof fetch;

async function parseResponse<T>(response: Response): Promise<T> {
  const isJson = response.headers.get("content-type")?.includes("application/json");
  if (!response.ok) {
    if (isJson) {
      const payload = (await response.json()) as { detail?: string };
      throw new FederationApiError(response.status, payload.detail ?? `API returned ${response.status}`);
    }
    throw new FederationApiError(response.status, `API returned ${response.status}`);
  }
  if (!isJson) {
    throw new FederationApiError(response.status, "Expected a JSON response from the federation API");
  }
  return (await response.json()) as T;
}

export function resolveFederationAdmin(context: FederationPrototypeContext | SentinelPrototypeContext) {
  return context.admins.find((admin) => admin.email === "federation.admin@medx-demo.local") ?? context.admins[0] ?? null;
}

export function createFederationApi(fetcher: Fetcher = fetch) {
  async function request<T>(path: string, options?: RequestInit, adminId?: number): Promise<T> {
    const headers = new Headers(options?.headers ?? {});
    if (!headers.has("Content-Type") && options?.body) {
      headers.set("Content-Type", "application/json");
    }
    if (adminId) {
      headers.set("X-Federation-Admin-Id", String(adminId));
    }
    const response = await fetcher(`${MEDX_API_BASE}${path}`, {
      ...options,
      headers,
      cache: "no-store",
    });
    return parseResponse<T>(response);
  }

  return {
    getFederationContext() {
      return request<FederationPrototypeContext>("/api/v1/federation/prototype-context");
    },
    getSentinelContext() {
      return request<SentinelPrototypeContext>("/api/v1/sentinel/prototype-context");
    },
    listExperiments(adminId: number) {
      return request<FederationExperiment[]>("/api/v1/federation/experiments", undefined, adminId);
    },
    createExperiment(adminId: number, payload: { name: string; scenario: string; configured_rounds: number; deterministic_seed: number }) {
      return request<FederationExperiment>(
        "/api/v1/federation/experiments",
        { method: "POST", body: JSON.stringify(payload) },
        adminId
      );
    },
    runExperiment(adminId: number, experimentId: number, payload: { rounds?: number | null; sentinel_enabled?: boolean }) {
      return request<FederationExperimentDetail>(
        `/api/v1/federation/experiments/${experimentId}/run`,
        { method: "POST", body: JSON.stringify(payload) },
        adminId
      );
    },
    getExperimentDetail(adminId: number, experimentId: number) {
      return request<FederationExperimentDetail>(`/api/v1/federation/experiments/${experimentId}/detail`, undefined, adminId);
    },
    listSentinelRuns(adminId: number) {
      return request<SentinelRun[]>("/api/v1/sentinel/runs", undefined, adminId);
    },
    listModelVersions(adminId: number) {
      return request<FederationModelVersion[]>("/api/v1/federation/model-versions", undefined, adminId);
    },
    listEvidenceLineage(adminId: number, hospitalCode?: string) {
      const suffix = hospitalCode ? `?hospital_code=${encodeURIComponent(hospitalCode)}` : "";
      return request<EvidenceLineage[]>(`/api/v1/federation/evidence-lineage${suffix}`, undefined, adminId);
    },
    localInference(doctorId: number, payload: { prescription_id: number; model_version_id: number }) {
      const headers = new Headers({ "Content-Type": "application/json", "X-Doctor-Id": String(doctorId) });
      return fetch(`${MEDX_API_BASE}/api/v1/federation/local-inference`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        cache: "no-store",
      }).then((response) => parseResponse<FederationInferenceResponse>(response));
    },
    listSentinelProofs(adminId: number) {
      return request<SentinelComparisonProof[]>("/api/v1/sentinel/proofs", undefined, adminId);
    },
    replaySentinelProof(adminId: number, proofId: number) {
      return request<SentinelReplayResponse>(`/api/v1/sentinel/proofs/${proofId}/replay`, undefined, adminId);
    },
    getSentinelRun(adminId: number, runId: number) {
      return request<SentinelRunDetail>(`/api/v1/sentinel/runs/${runId}`, undefined, adminId);
    },
    listTrustStates(adminId: number) {
      return request<HospitalTrustState[]>("/api/v1/sentinel/hospitals/trust", undefined, adminId);
    },
    compareSentinel(
      adminId: number,
      payload: { scenario: string; rounds: number; seed: number; name: string },
      signal?: AbortSignal
    ) {
      return request<SentinelCompareResponse>(
        "/api/v1/sentinel/experiments/compare",
        { method: "POST", body: JSON.stringify(payload), signal },
        adminId
      );
    },
  };
}

function normalizeMetricKey(key: string) {
  return key.replace(/^macro_/, "");
}

export function metricValue(metrics: Record<string, unknown> | undefined, key: string): number | null {
  const value = metrics?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function nestedMetricValue(metrics: Record<string, unknown> | undefined, key: string): number | null {
  const direct = metricValue(metrics, key);
  if (direct !== null) return direct;
  const nestedKey = normalizeMetricKey(key);
  for (const bucket of ["macro_validation_metrics", "macro", "weighted_validation_metrics"]) {
    const nested = metrics?.[bucket];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const nestedValue = metricValue(nested as Record<string, unknown>, nestedKey);
      if (nestedValue !== null) return nestedValue;
    }
  }
  return null;
}

export function metricNumber(metrics: Record<string, unknown> | undefined, key: string): number {
  return nestedMetricValue(metrics, key) ?? 0;
}

export function macroMetrics(detail: FederationExperimentDetail) {
  return detail.macro_final_global_metrics.macro ?? {};
}

export function buildRoundPerformance(detail: FederationExperimentDetail) {
  const round0 = detail.macro_round0_global_metrics.macro ?? {};
  return [
    {
      round: 0,
      f1: nestedMetricValue(round0, "f1"),
      recall: nestedMetricValue(round0, "recall"),
      falseNegatives: nestedMetricValue(round0, "false_negative_count"),
    },
    ...detail.rounds.map((round) => ({
      round: round.round_number,
      f1: nestedMetricValue(round.aggregated_metrics, "macro_f1"),
      recall: nestedMetricValue(round.aggregated_metrics, "macro_recall"),
      falseNegatives: nestedMetricValue(round.aggregated_metrics, "macro_false_negative_count"),
    })),
  ];
}

export function falseNegativeReduction(comparison: SentinelCompareResponse | null): number | null {
  if (!comparison) return null;
  return comparison.false_negative_comparison.baseline - comparison.false_negative_comparison.sentinel;
}

export function lifecycleStatus(detail: FederationExperimentDetail, status: string, eventType?: string): string {
  if (detail.experiment.status === "COMPLETED" && status === "RUNNING") {
    return eventType === "FLOWER_SERVER_STARTED" ? "HISTORICAL_START" : "HISTORICAL_RUNNING";
  }
  return status;
}

export function lifecycleBadgeTone(lifecycleLabel: string): "mint" | "rose" | "amber" | "neutral" {
  if (lifecycleLabel.startsWith("HISTORICAL_")) return "neutral";
  if (lifecycleLabel === "COMPLETED") return "mint";
  if (lifecycleLabel === "FAILED") return "rose";
  return "amber";
}

export function aggregationOutcomeLabel(run: SentinelRunDetail | null): string {
  if (!run) return "No Sentinel run loaded";
  const quarantined = run.client_assessments.some((assessment) => assessment.aggregation_action === "QUARANTINE");
  if (run.run.safe_round_outcome === "AGGREGATION_ALLOWED" && quarantined) {
    return "Aggregation allowed after excluding the quarantined contribution.";
  }
  return run.run.safe_round_outcome.replaceAll("_", " ");
}

export function comparisonFromProof(proof: SentinelComparisonProof): SentinelCompareResponse {
  return {
    scenario: proof.scenario,
    seed: proof.deterministic_seed,
    rounds: proof.round_count,
    baseline_experiment_id: proof.baseline_experiment_id,
    sentinel_experiment_id: proof.sentinel_experiment_id,
    sentinel_run_id: proof.sentinel_run_id,
    baseline_metrics: proof.baseline_metrics,
    sentinel_metrics: proof.sentinel_metrics,
    client_actions: proof.client_actions,
    site_safety_recommendations: proof.site_recommendations,
    baseline_model_hash: proof.baseline_model_hash,
    protected_model_hash: proof.protected_model_hash,
    false_negative_comparison: {
      baseline: metricNumber(proof.baseline_metrics.macro, "false_negative_count"),
      sentinel: metricNumber(proof.sentinel_metrics.macro, "false_negative_count"),
    },
    limitations: proof.limitations,
  };
}

export function actionCounts(assessments: SentinelClientAssessment[]) {
  return assessments.reduce(
    (counts, assessment) => ({
      accepted: counts.accepted + (assessment.aggregation_action === "ACCEPT" ? 1 : 0),
      downweighted: counts.downweighted + (assessment.aggregation_action === "DOWNWEIGHT" ? 1 : 0),
      quarantined: counts.quarantined + (assessment.aggregation_action === "QUARANTINE" ? 1 : 0),
    }),
    { accepted: 0, downweighted: 0, quarantined: 0 }
  );
}

export function hospitalCode(detail: FederationExperimentDetail | null, hospitalId: number) {
  return detail?.datasets.find((dataset) => dataset.hospital_id === hospitalId)?.hospital_code ?? `Hospital ${hospitalId}`;
}
