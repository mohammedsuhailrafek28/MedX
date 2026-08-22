"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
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
  macroMetrics,
  metricValue,
  nestedMetricValue,
  resolveFederationAdmin,
  type FederationApiError,
  type FederationDataset,
  type FederationExperimentDetail,
  type FederationPrototypeContext,
  type HospitalTrustState,
  type SentinelComparisonProof,
  type SentinelClientAssessment,
  type SentinelCompareResponse,
  type SentinelPrototypeContext,
  type SentinelRunDetail,
  type SentinelSiteAssessment,
} from "@/lib/federation-api";

type DashboardState = {
  federationContext: FederationPrototypeContext | null;
  sentinelContext: SentinelPrototypeContext | null;
  adminId: number | null;
  latestRun: SentinelRunDetail | null;
  experimentDetail: FederationExperimentDetail | null;
  trustStates: HospitalTrustState[];
  proofs: SentinelComparisonProof[];
  activeProof: SentinelComparisonProof | null;
  comparison: SentinelCompareResponse | null;
  sourceLabel: string;
};

const api = createFederationApi();

const actionTone = {
  ACCEPT: "mint",
  DOWNWEIGHT: "amber",
  QUARANTINE: "rose",
} as const;

const recommendationTone = {
  ALLOW: "mint",
  FLAG_FOR_REVIEW: "amber",
  ABSTAIN_TO_LOCAL_FALLBACK: "blue",
} as const;

function formatPercent(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "Unavailable";
  return `${Math.round(value * 100)}%`;
}

function formatMetric(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "Unavailable";
  return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}

function shortHash(value: string) {
  return value ? `${value.slice(0, 10)}...${value.slice(-6)}` : "Not available";
}

function formatCount(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? "Unavailable" : String(value);
}

function distributionLabel(dataset: FederationDataset) {
  const distribution = dataset.class_distribution;
  const escalate = metricValue(distribution, "escalate_or_abstain");
  const routine = metricValue(distribution, "routine_or_safe");
  const positive = metricValue(distribution, "positive");
  const negative = metricValue(distribution, "negative");
  if (escalate !== null || routine !== null) {
    return `${formatCount(escalate)} escalate/abstain / ${formatCount(routine)} routine/safe`;
  }
  if (positive !== null || negative !== null) {
    return `${formatCount(positive)} positive / ${formatCount(negative)} negative`;
  }
  return `Unavailable; total ${dataset.total_count}, risk rate ${formatPercent(dataset.positive_rate)}`;
}

function errorMessage(error: unknown) {
  const typed = error as FederationApiError;
  return typed?.detail ?? (error instanceof Error ? error.message : "Federation API unavailable");
}

async function loadInitialState(): Promise<DashboardState> {
  const [federationContext, sentinelContext] = await Promise.all([api.getFederationContext(), api.getSentinelContext()]);
  const admin = resolveFederationAdmin(federationContext) ?? resolveFederationAdmin(sentinelContext);
  if (!admin) {
    return {
      federationContext,
      sentinelContext,
      adminId: null,
      latestRun: null,
      experimentDetail: null,
      trustStates: [],
      proofs: [],
      activeProof: null,
      comparison: null,
      sourceLabel: "No federation administrator found",
    };
  }
  const [runs, trustStates, experiments, proofs] = await Promise.all([
    api.listSentinelRuns(admin.id),
    api.listTrustStates(admin.id).catch(() => []),
    api.listExperiments(admin.id),
    api.listSentinelProofs(admin.id).catch(() => []),
  ]);
  const verifiedProof = proofs.find((proof) => proof.verification_status === "VERIFIED") ?? proofs[0] ?? null;
  if (verifiedProof) {
    const [latestRun, experimentDetail] = await Promise.all([
      api.getSentinelRun(admin.id, verifiedProof.sentinel_run_id),
      api.getExperimentDetail(admin.id, verifiedProof.sentinel_experiment_id),
    ]);
    return {
      federationContext,
      sentinelContext,
      adminId: admin.id,
      latestRun,
      experimentDetail,
      trustStates,
      proofs,
      activeProof: verifiedProof,
      comparison: comparisonFromProof(verifiedProof),
      sourceLabel: `SAVED ${verifiedProof.verification_status} RUN #${verifiedProof.id}`,
    };
  }
  const latestRunSummary = runs[0] ?? null;
  if (!latestRunSummary) {
    const latestExperiment = experiments.find((experiment) => experiment.status === "COMPLETED") ?? experiments[0] ?? null;
    const experimentDetail = latestExperiment ? await api.getExperimentDetail(admin.id, latestExperiment.id) : null;
    return {
      federationContext,
      sentinelContext,
      adminId: admin.id,
      latestRun: null,
      experimentDetail,
      trustStates,
      proofs,
      activeProof: null,
      comparison: null,
      sourceLabel: latestExperiment ? `Persisted experiment #${latestExperiment.id}` : "No persisted federation run yet",
    };
  }
  const latestRun = await api.getSentinelRun(admin.id, latestRunSummary.id);
  const experimentDetail = await api.getExperimentDetail(admin.id, latestRun.run.experiment_id);
  return {
    federationContext,
    sentinelContext,
    adminId: admin.id,
    latestRun,
    experimentDetail,
    trustStates,
    proofs,
    activeProof: null,
    comparison: null,
    sourceLabel: `SAVED UNVERIFIED RUN #${latestRun.run.id}`,
  };
}

export function FederationCommandCenter() {
  const [state, setState] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runnerError, setRunnerError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [scenario, setScenario] = useState("poisoning");
  const [rounds, setRounds] = useState(3);
  const [seed, setSeed] = useState(20260807);
  const abortRef = useRef<AbortController | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setState(await loadInitialState());
    } catch (currentError) {
      setError(errorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    return () => abortRef.current?.abort();
  }, []);

  async function runScenario(nextScenario = scenario) {
    if (!state?.adminId || running) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setRunnerError(null);
    try {
      const comparison = await api.compareSentinel(
        state.adminId,
        {
          scenario: nextScenario,
          rounds,
          seed,
          name: `Stage 6 dashboard ${nextScenario}`,
        },
        controller.signal
      );
      const [latestRun, experimentDetail, trustStates, proofs] = await Promise.all([
        api.getSentinelRun(state.adminId, comparison.sentinel_run_id),
        api.getExperimentDetail(state.adminId, comparison.sentinel_experiment_id),
        api.listTrustStates(state.adminId).catch(() => state.trustStates),
        api.listSentinelProofs(state.adminId).catch(() => state.proofs),
      ]);
      setScenario(nextScenario);
      setState({
        ...state,
        latestRun,
        experimentDetail,
        trustStates,
        proofs,
        activeProof: null,
        comparison,
        sourceLabel: `LIVE COMPLETED run #${comparison.sentinel_run_id}`,
      });
    } catch (currentError) {
      setRunnerError(errorMessage(currentError));
    } finally {
      setRunning(false);
    }
  }

  if (loading) {
    return <StatusPanel title="Loading federation command center" message="Resolving the seeded federation administrator and latest persisted Sentinel run." />;
  }
  if (error) {
    return <StatusPanel title="Federation API unavailable" message={error} />;
  }
  if (!state) {
    return <StatusPanel title="No command state" message="No federation state could be loaded." />;
  }

  return (
    <div className="space-y-8">
      <CommandHeader state={state} />
      <SavedDemoSelector state={state} setState={setState} />
      <ScenarioRunner
        scenario={scenario}
        rounds={rounds}
        seed={seed}
        running={running}
        error={runnerError}
        supportedScenarios={state.sentinelContext?.supported_scenarios ?? []}
        onScenario={setScenario}
        onRounds={setRounds}
        onSeed={setSeed}
        onRun={() => void runScenario()}
        onPoison={() => void runScenario("poisoning")}
        onRefresh={() => void refresh()}
      />
      {state.experimentDetail ? (
        <>
          <HospitalNetwork detail={state.experimentDetail} run={state.latestRun} trustStates={state.trustStates} />
          <OverviewMetrics detail={state.experimentDetail} run={state.latestRun} />
          <RoundMetrics detail={state.experimentDetail} />
          <ParticipantAccounting detail={state.experimentDetail} run={state.latestRun} />
          <PrivacyBoundary limitations={[...(state.federationContext?.limitations ?? []), ...(state.sentinelContext?.limitations ?? [])]} />
          <FedAvgSentinelComparison comparison={state.comparison} detail={state.experimentDetail} run={state.latestRun} />
          <div className="grid gap-4 lg:grid-cols-2">
            <LinkCard href={`/federation/experiments/${state.experimentDetail.experiment.id}`} title="Open experiment detail" detail="Inspect rounds, clients, model hashes, events and hospital comparisons." />
            {state.latestRun ? (
              <LinkCard href={`/sentinel/runs/${state.latestRun.run.id}`} title="Open Sentinel agent trace" detail="Review every autonomous update, trust, aggregation, and site-safety event." />
            ) : null}
          </div>
        </>
      ) : (
        <EmptyRunState onPoison={() => void runScenario("poisoning")} running={running} />
      )}
    </div>
  );
}

function CommandHeader({ state }: { state: DashboardState }) {
  const detail = state.experimentDetail;
  const finalHash = detail?.final_model_weights_hash ?? state.latestRun?.run.aggregated_model_hash ?? "";
  const macro = detail ? macroMetrics(detail) : {};

  return (
    <header className="surface overflow-hidden p-7 sm:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="eyebrow">Command Center</p>
          <h1 className="mt-3 max-w-4xl text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.04em] text-clinical-ink md:text-6xl">MedX Federation Command Center</h1>
          <p className="mt-4 max-w-3xl text-[15px] leading-7 text-clinical-muted">
            Judge-facing proof that Flower keeps hospital records local while Sentinel inspects model updates, changes aggregation, and explains deployment safety.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
          <Badge tone="amber">Synthetic multi-hospital demonstration</Badge>
          <Badge tone="rose">Not for clinical use</Badge>
          <Badge tone="mint">Raw records remain hospital-local</Badge>
          <Badge tone="neutral">No DP or secure aggregation</Badge>
        </div>
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <InfoTile label="Experiment / scenario" value={detail ? `#${detail.experiment.id} / ${detail.experiment.scenario}` : "No persisted experiment"} />
        <InfoTile label="Live/saved state" value={state.sourceLabel} />
        <InfoTile label="Experiment status / round" value={detail ? `${detail.experiment.status} / ${detail.experiment.current_round}` : state.sourceLabel} />
        <InfoTile label="Flower / schema" value={`${state.federationContext?.flower_version ?? "Flower"} / ${detail?.experiment.feature_schema_version ?? "schema pending"}`} />
        <InfoTile label="Seed / macro recall" value={`${detail?.experiment.deterministic_seed ?? 20260807} / ${formatMetric(metricValue(macro, "recall"))}`} />
      </div>
      <div className="mt-5 rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-clinical-muted">Final model weights hash</p>
            <p className="mt-1 break-all font-mono text-sm text-clinical-teal">{finalHash || "No model hash available"}</p>
          </div>
          <button
            type="button"
            disabled={!finalHash}
            onClick={() => void navigator.clipboard?.writeText(finalHash)}
            className="clinical-button-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            Copy hash
          </button>
        </div>
      </div>
    </header>
  );
}

function ScenarioRunner(props: {
  scenario: string;
  rounds: number;
  seed: number;
  running: boolean;
  error: string | null;
  supportedScenarios: string[];
  onScenario: (value: string) => void;
  onRounds: (value: number) => void;
  onSeed: (value: number) => void;
  onRun: () => void;
  onPoison: () => void;
  onRefresh: () => void;
}) {
  const scenarios = props.supportedScenarios.length ? props.supportedScenarios : ["baseline", "noisy", "poisoning", "integrity_failure", "low_quality"];
  return (
    <Card>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="eyebrow">Scenario Runner</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Run real Flower plus Sentinel comparison</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-clinical-muted">
            The backend call is synchronous, so the dashboard shows an honest indeterminate state and keeps the latest persisted result visible if the live run fails.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[190px_100px_140px_auto_auto]">
          <label className="grid gap-1 text-sm font-medium text-clinical-muted">
            Scenario
            <select
              className="clinical-field"
              value={props.scenario}
              onChange={(event) => props.onScenario(event.target.value)}
              disabled={props.running}
              aria-label="Scenario"
            >
              {scenarios.map((scenario) => (
                <option key={scenario} value={scenario}>
                  {scenario}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-clinical-muted">
            Rounds
            <input className="clinical-field" type="number" min={1} max={5} value={props.rounds} disabled={props.running} onChange={(event) => props.onRounds(Number(event.target.value))} />
          </label>
          <label className="grid gap-1 text-sm font-medium text-clinical-muted">
            Seed
            <input className="clinical-field" type="number" value={props.seed} disabled={props.running} onChange={(event) => props.onSeed(Number(event.target.value))} />
          </label>
          <button type="button" disabled={props.running} onClick={props.onRun} className="clinical-button-primary disabled:cursor-not-allowed disabled:opacity-60">
            {props.running ? "Running..." : "Run comparison"}
          </button>
          <button type="button" disabled={props.running} onClick={props.onPoison} className="clinical-button-secondary disabled:cursor-not-allowed disabled:opacity-60">
            Run Poisoning Comparison
          </button>
        </div>
      </div>
      {props.running ? <p role="status" className="mt-4 rounded-lg border border-med-blue/25 bg-med-blue/10 p-3 text-sm text-med-blue">Live Flower/Sentinel execution in progress. No streaming is simulated.</p> : null}
      {props.error ? (
        <div className="mt-4 rounded-lg border border-med-rose/30 bg-med-rose/10 p-3 text-sm text-med-rose">
          {props.error}
          <button type="button" onClick={props.onRefresh} className="ml-3 font-semibold underline">Refresh persisted result</button>
        </div>
      ) : null}
    </Card>
  );
}

function SavedDemoSelector({ state, setState }: { state: DashboardState; setState: (state: DashboardState) => void }) {
  const [scenarioFilter, setScenarioFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [replayingId, setReplayingId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const filtered = state.proofs.filter((proof) => {
    const scenarioOk = scenarioFilter === "all" || proof.scenario === scenarioFilter;
    const statusOk = statusFilter === "all" || proof.verification_status === statusFilter;
    return scenarioOk && statusOk;
  });

  async function replay(proof: SentinelComparisonProof) {
    if (!state.adminId || replayingId) return;
    setReplayingId(proof.id);
    setMessage(null);
    try {
      const replayed = await api.replaySentinelProof(state.adminId, proof.id);
      const experimentDetail = await api.getExperimentDetail(state.adminId, proof.sentinel_experiment_id);
      setState({
        ...state,
        latestRun: replayed.run,
        experimentDetail,
        activeProof: proof,
        comparison: comparisonFromProof(proof),
        sourceLabel: `SAVED ${proof.verification_status} RUN #${proof.id}`,
      });
      setMessage(`${replayed.label}. No Flower run, database write, or trust-history update was started.`);
    } catch (currentError) {
      setMessage(errorMessage(currentError));
    } finally {
      setReplayingId(null);
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Saved Demo Selector</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Replay verified persisted proof, or run live separately</h2>
          <p className="mt-2 text-sm leading-6 text-clinical-muted">Saved proofs store explicit FedAvg/Sentinel pairs matched by scenario, seed, dataset manifest, schema, model type, and round count.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1 text-sm font-medium text-clinical-muted">
            Scenario
            <select className="clinical-field" value={scenarioFilter} onChange={(event) => setScenarioFilter(event.target.value)}>
              <option value="all">All</option>
              <option value="baseline">baseline</option>
              <option value="noisy">noisy</option>
              <option value="poisoning">poisoning</option>
              <option value="integrity_failure">integrity_failure</option>
              <option value="low_quality">low_quality</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-clinical-muted">
            Verification
            <select className="clinical-field" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </label>
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        {filtered.length ? (
          filtered.map((proof) => (
            <article key={proof.id} className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={proof.verification_status === "VERIFIED" ? "mint" : proof.verification_status === "FAILED" ? "rose" : "amber"}>SAVED {proof.verification_status} RUN</Badge>
                    <Badge tone="neutral">{proof.scenario}</Badge>
                    <Badge tone="blue">seed {proof.deterministic_seed}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-clinical-muted">
                    Proof #{proof.id} · baseline experiment #{proof.baseline_experiment_id} · Sentinel experiment #{proof.sentinel_experiment_id} · run #{proof.sentinel_run_id} · {new Date(proof.created_at).toLocaleString()}
                  </p>
                  <p className="mt-2 break-all font-mono text-xs text-clinical-muted">manifest {proof.dataset_manifest_hash}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void replay(proof)} disabled={replayingId !== null} className="clinical-button-secondary disabled:opacity-60">
                    {replayingId === proof.id ? "Replaying..." : "Replay Verified Proof"}
                  </button>
                  <Link href={`/sentinel/runs/${proof.sentinel_run_id}`} className="clinical-button-secondary">
                    Open trace
                  </Link>
                </div>
              </div>
            </article>
          ))
        ) : (
          <p className="rounded-xl border border-med-amber/25 bg-med-amber/10 p-4 text-sm text-med-amber">No saved proofs match the selected filters. Use the preparation command with `--ensure-verified-proof` or run a live comparison intentionally.</p>
        )}
      </div>
      {message ? <p role="status" className="mt-4 rounded-lg border border-med-blue/25 bg-med-blue/10 p-3 text-sm text-med-blue">{message}</p> : null}
    </Card>
  );
}

function HospitalNetwork({ detail, run, trustStates }: { detail: FederationExperimentDetail; run: SentinelRunDetail | null; trustStates: HospitalTrustState[] }) {
  const clientsByHospital = new Map(run?.client_assessments.map((assessment) => [assessment.hospital_id, assessment]));
  const sitesByHospital = new Map(run?.site_assessments.map((assessment) => [assessment.hospital_id, assessment]));
  const trustByHospital = new Map(trustStates.map((state) => [state.hospital_id, state]));
  return (
    <Card>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Hospital Network</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Three non-IID hospitals, one Flower coordinator</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-clinical-muted">Directional paths show model updates to the coordinator and global redistribution. State animation is restrained and only marks persisted run outcomes.</p>
        </div>
        <Badge tone="neutral">Local/offline prototype</Badge>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.25fr]">
        <NetworkSvg datasets={detail.datasets} assessments={run?.client_assessments ?? []} />
        <div className="grid gap-3">
          {detail.datasets.map((dataset) => (
            <HospitalNodeCard
              key={dataset.hospital_id}
              dataset={dataset}
              client={clientsByHospital.get(dataset.hospital_id)}
              site={sitesByHospital.get(dataset.hospital_id)}
              trust={trustByHospital.get(dataset.hospital_id)}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

function NetworkSvg({ datasets, assessments }: { datasets: FederationDataset[]; assessments: SentinelClientAssessment[] }) {
  const positions = [
    { x: 50, y: 80 },
    { x: 250, y: 55 },
    { x: 250, y: 185 },
  ];
  const center = { x: 150, y: 135 };
  const assessmentByHospital = new Map(assessments.map((assessment) => [assessment.hospital_id, assessment]));
  return (
    <figure aria-label="Flower coordinator network with three hospital clients" className="rounded-[16px] border border-clinical-border bg-clinical-frost p-4">
      <svg viewBox="0 0 320 250" role="img" className="h-auto w-full">
        <title>Flower coordinator receives hospital updates and redistributes a global model</title>
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill="#087F75" />
          </marker>
          <marker id="arrowBack" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill="#1D67E8" />
          </marker>
        </defs>
        {datasets.map((dataset, index) => {
          const pos = positions[index] ?? positions[0];
          const action = assessmentByHospital.get(dataset.hospital_id)?.aggregation_action ?? "ACCEPT";
          const stroke = action === "QUARANTINE" ? "#dc2626" : action === "DOWNWEIGHT" ? "#b7791f" : "#087F75";
          return (
            <g key={dataset.hospital_id}>
              <line x1={pos.x} y1={pos.y} x2={center.x} y2={center.y} stroke={stroke} strokeWidth="3" markerEnd="url(#arrow)" strokeDasharray={action === "QUARANTINE" ? "6 5" : "0"} />
              <line x1={center.x} y1={center.y + 10} x2={pos.x} y2={pos.y + 10} stroke="#1D67E8" strokeWidth="2" markerEnd="url(#arrowBack)" opacity="0.45" />
              <circle cx={pos.x} cy={pos.y} r="28" fill="#F9FCFD" stroke={stroke} strokeWidth="3" />
              <text x={pos.x} y={pos.y - 2} textAnchor="middle" fill="#0B1728" fontSize="9" fontWeight="800">{dataset.hospital_code.replace("MEDX-", "")}</text>
              <text x={pos.x} y={pos.y + 12} textAnchor="middle" fill="#637386" fontSize="8">{action}</text>
            </g>
          );
        })}
        <circle cx={center.x} cy={center.y} r="40" fill="#F9FCFD" stroke="#087F75" strokeWidth="3" />
        <text x={center.x} y={center.y - 5} textAnchor="middle" fill="#0B1728" fontSize="12" fontWeight="800">Flower</text>
        <text x={center.x} y={center.y + 12} textAnchor="middle" fill="#1D67E8" fontSize="9">global model</text>
      </svg>
      <figcaption className="mt-3 text-xs leading-5 text-clinical-muted">Solid arrows are persisted model-update outcomes. Blue return paths indicate global model redistribution after aggregation.</figcaption>
    </figure>
  );
}

function HospitalNodeCard({ dataset, client, site, trust }: { dataset: FederationDataset; client?: SentinelClientAssessment; site?: SentinelSiteAssessment; trust?: HospitalTrustState }) {
  return (
    <article className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.01em] text-clinical-ink">{dataset.hospital_code}</h3>
          <p className="text-sm text-clinical-muted">{dataset.hospital_name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={client ? actionTone[client.aggregation_action] : "neutral"}>{client?.aggregation_action ?? "No Sentinel action"}</Badge>
          <Badge tone={site ? recommendationTone[site.deployment_recommendation] : "neutral"}>{site?.deployment_recommendation ?? "No site assessment"}</Badge>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <Stat label="Distribution" value={distributionLabel(dataset)} />
        <Stat label="Local samples" value={String(dataset.total_count)} />
        <Stat label="Workflow-derived" value={String(dataset.workflow_derived_count)} />
        <Stat label="Synthetic" value={String(dataset.synthetic_count)} />
        <Stat label="Positive-risk rate" value={formatPercent(dataset.positive_rate)} />
        <Stat label="Missing evidence" value={formatPercent(dataset.missing_evidence_rate)} />
        <Stat label="Trust score" value={client ? `${Math.round(client.update_trust_score)}/100` : trust ? `${Math.round(trust.rolling_trust_score)}/100` : "Pending"} />
        <Stat label="Effective weight" value={client ? String(client.effective_aggregation_weight) : "Pending"} />
      </dl>
    </article>
  );
}

function OverviewMetrics({ detail, run }: { detail: FederationExperimentDetail; run: SentinelRunDetail | null }) {
  const macro = macroMetrics(detail);
  const counts = actionCounts(run?.client_assessments ?? []);
  const totals = detail.datasets.reduce(
    (sum, dataset) => ({
      samples: sum.samples + dataset.total_count,
      workflow: sum.workflow + dataset.workflow_derived_count,
    }),
    { samples: 0, workflow: 0 }
  );
  const metrics = [
    ["Participating hospitals", String(detail.datasets.length)],
    ["Completed rounds", String(detail.experiment.current_round)],
    ["Total local samples", String(totals.samples)],
    ["Workflow-derived evidence", String(totals.workflow)],
    ["Macro F1", formatMetric(metricValue(macro, "f1"))],
    ["Macro recall", formatMetric(metricValue(macro, "recall"))],
    ["False negatives", formatCount(metricValue(macro, "false_negative_count"))],
    ["Accepted / downweighted / quarantined", `${counts.accepted} / ${counts.downweighted} / ${counts.quarantined}`],
  ];
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(([label, value]) => (
        <InfoTile key={label} label={label} value={value} />
      ))}
    </section>
  );
}

function ParticipantAccounting({ detail, run }: { detail: FederationExperimentDetail; run: SentinelRunDetail | null }) {
  const selected = detail.datasets.length;
  const assessed = run?.client_assessments.length ?? 0;
  const aggregated = run?.client_assessments.filter((assessment) => assessment.effective_aggregation_weight > 0).length ?? 0;
  const downweighted = run?.client_assessments.filter((assessment) => assessment.aggregation_action === "DOWNWEIGHT").length ?? 0;
  const quarantined = run?.client_assessments.filter((assessment) => assessment.aggregation_action === "QUARANTINE").length ?? 0;
  const excluded = run?.client_assessments.filter((assessment) => assessment.effective_aggregation_weight === 0).length ?? 0;
  return (
    <Card>
      <p className="eyebrow">Participant Accounting</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Selected, assessed, aggregated, downweighted, quarantined, and excluded</h2>
      <p className="mt-2 text-sm leading-6 text-clinical-muted">{aggregationOutcomeLabel(run)}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <InfoTile label="Selected" value={String(selected)} />
        <InfoTile label="Assessed" value={run ? String(assessed) : "No Sentinel run"} />
        <InfoTile label="Aggregated" value={run ? String(aggregated) : "No Sentinel run"} />
        <InfoTile label="Downweighted" value={run ? String(downweighted) : "No Sentinel run"} />
        <InfoTile label="Quarantined" value={run ? String(quarantined) : "No Sentinel run"} />
        <InfoTile label="Excluded" value={run ? String(excluded) : "No Sentinel run"} />
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-clinical-muted">
            <tr>
              {["Hospital", "Action", "Original", "Multiplier", "Effective", "Reason"].map((heading) => (
                <th key={heading} className="px-3 py-2">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(run?.client_assessments ?? []).map((assessment) => (
              <tr key={assessment.id} className="border-t border-clinical-border align-top">
                <td className="px-3 py-3 font-semibold text-clinical-ink">{hospitalCode(detail, assessment.hospital_id)}</td>
                <td className="px-3 py-3"><Badge tone={actionTone[assessment.aggregation_action]}>{assessment.aggregation_action}</Badge></td>
                <td className="px-3 py-3">{assessment.original_sample_weight}</td>
                <td className="px-3 py-3">{assessment.trust_multiplier}</td>
                <td className="px-3 py-3">{assessment.effective_aggregation_weight}</td>
                <td className="px-3 py-3 text-clinical-muted">{assessment.flags.length ? assessment.flags.join(", ") : "No Sentinel trust flags"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!run ? <p className="mt-4 text-sm text-clinical-muted">Run or replay a Sentinel proof to reconcile assessed and aggregated participants.</p> : null}
    </Card>
  );
}

function RoundMetrics({ detail }: { detail: FederationExperimentDetail }) {
  const series = buildRoundPerformance(detail);
  return (
    <Card>
      <p className="eyebrow">Round Performance</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Round 0 through final round</h2>
      <p className="mt-2 text-sm text-clinical-muted">Values are read from persisted backend metrics. No intermediate values are fabricated.</p>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="h-72 min-w-0" aria-label="Line chart of macro F1 and macro recall by round">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
            <LineChart data={series}>
              <CartesianGrid stroke="#D8E4EB" />
              <XAxis dataKey="round" stroke="#637386" />
              <YAxis stroke="#637386" domain={[0, 1]} />
              <Tooltip contentStyle={{ background: "#F9FCFD", border: "1px solid #D8E4EB", color: "#0B1728" }} />
              <Legend />
              <Line type="monotone" dataKey="f1" name="Macro F1" stroke="#087F75" strokeWidth={3} dot />
              <Line type="monotone" dataKey="recall" name="Macro recall" stroke="#1D67E8" strokeWidth={3} dot />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="h-72 min-w-0" aria-label="Bar chart of false negatives by round">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
            <BarChart data={series}>
              <CartesianGrid stroke="#D8E4EB" />
              <XAxis dataKey="round" stroke="#637386" />
              <YAxis stroke="#637386" />
              <Tooltip contentStyle={{ background: "#F9FCFD", border: "1px solid #D8E4EB", color: "#0B1728" }} />
              <Bar dataKey="falseNegatives" name="False negatives" fill="#b7791f" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}

function PrivacyBoundary({ limitations }: { limitations: string[] }) {
  return (
    <Card>
      <p className="eyebrow">Privacy Boundary</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">What stays local versus what reaches the coordinator</h2>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <BoundaryColumn title="Hospital-local" items={["raw clinical records", "pharmacist interventions", "near-miss details", "validation rows"]} tone="mint" />
        <BoundaryColumn title="Shared with coordinator" items={["parameters during Flower execution", "update hashes and norms", "sample counts", "aggregate metrics", "trust signals"]} tone="blue" />
        <BoundaryColumn title="Not implemented" items={["differential privacy", "secure aggregation", "encrypted production transport", "compliance certification"]} tone="amber" />
      </div>
      <div className="mt-5 rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
        <p className="text-sm font-semibold text-clinical-teal">Evidence provenance path</p>
        <p className="mt-3 text-sm leading-7 text-clinical-muted">
          {"Clinical event -> pharmacist outcome -> structured hospital-local evidence -> local dataset manifest -> Flower client training -> model update -> Sentinel assessment -> aggregation action -> site-safety recommendation."}
        </p>
        <p className="mt-2 text-sm leading-6 text-clinical-muted">
          This proves provenance into local federation datasets. It does not claim that one newly recorded near miss caused the deterministic poisoning reduction from 20 to 12.
        </p>
      </div>
      <ul className="mt-5 grid gap-2 text-sm text-clinical-muted">
        {Array.from(new Set(limitations)).slice(0, 5).map((item) => (
          <li key={item}>Boundary: {item}</li>
        ))}
      </ul>
    </Card>
  );
}

export function FedAvgSentinelComparison({ comparison, detail, run }: { comparison: SentinelCompareResponse | null; detail: FederationExperimentDetail | null; run: SentinelRunDetail | null }) {
  const reduction = falseNegativeReduction(comparison);
  const currentMacro = detail ? macroMetrics(detail) : {};
  const sentinelMacro = comparison?.sentinel_metrics.macro ?? currentMacro;
  return (
    <Card>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">FedAvg Versus Sentinel</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Measured protection in the deterministic poisoning simulation</h2>
        </div>
        {reduction !== null ? <Badge tone={reduction > 0 ? "mint" : "amber"}>{reduction} fewer false negatives</Badge> : <Badge tone="neutral">Run comparison to populate</Badge>}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ComparisonPanel
          title="Ordinary FedAvg"
          rows={[
            ["Final macro F1", formatMetric(metricValue(comparison?.baseline_metrics.macro, "f1"))],
            ["Final macro recall", formatMetric(metricValue(comparison?.baseline_metrics.macro, "recall"))],
            ["False negatives", String(comparison?.false_negative_comparison.baseline ?? "Run required")],
            ["Model hash", shortHash(comparison?.baseline_model_hash ?? "")],
          ]}
        />
        <ComparisonPanel
          title="Sentinel Protected"
          rows={[
            ["Final macro F1", formatMetric(metricValue(sentinelMacro, "f1"))],
            ["Final macro recall", formatMetric(metricValue(sentinelMacro, "recall"))],
            ["False negatives", formatCount(comparison?.false_negative_comparison.sentinel ?? metricValue(sentinelMacro, "false_negative_count"))],
            ["Model hash", shortHash(comparison?.protected_model_hash ?? detail?.final_model_weights_hash ?? "")],
          ]}
        />
      </div>
      {comparison ? (
        <p className="mt-5 rounded-[12px] border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-clinical-teal">
          Ordinary FedAvg false negatives: {comparison.false_negative_comparison.baseline}; Sentinel false negatives: {comparison.false_negative_comparison.sentinel}.
        </p>
      ) : null}
      <div className="mt-5 grid gap-3">
        {(comparison?.client_actions ?? run?.client_assessments ?? []).map((action) => {
          const aggregationAction = "aggregation_action" in action ? action.aggregation_action : action.action;
          const effectiveWeight = "effective_aggregation_weight" in action ? action.effective_aggregation_weight : action.effective_weight;
          const hospital = "hospital_code" in action && action.hospital_code ? action.hospital_code : hospitalCode(detail, action.hospital_id);
          return (
            <div key={`${hospital}-${aggregationAction}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-clinical-border bg-clinical-frost p-3">
              <span className="font-semibold text-clinical-ink">{hospital}</span>
              <Badge tone={actionTone[aggregationAction]}>{aggregationAction}</Badge>
              <span className="text-sm text-clinical-muted">effective weight {effectiveWeight}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm leading-6 text-clinical-muted">This demonstrates protective behavior on deterministic synthetic data, not a real-world poisoning-detection guarantee.</p>
    </Card>
  );
}

export function ExperimentDetailView({ experimentId }: { experimentId: number }) {
  const [state, setState] = useState<DashboardState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [federationContext, sentinelContext] = await Promise.all([api.getFederationContext(), api.getSentinelContext()]);
        const admin = resolveFederationAdmin(federationContext) ?? resolveFederationAdmin(sentinelContext);
        if (!admin) throw new Error("No federation administrator found");
        const [experimentDetail, runs, trustStates] = await Promise.all([
          api.getExperimentDetail(admin.id, experimentId),
          api.listSentinelRuns(admin.id),
          api.listTrustStates(admin.id).catch(() => []),
        ]);
        const runSummary = runs.find((run) => run.experiment_id === experimentId) ?? null;
        const latestRun = runSummary ? await api.getSentinelRun(admin.id, runSummary.id) : null;
        setState({
          federationContext,
          sentinelContext,
          adminId: admin.id,
          latestRun,
          experimentDetail,
          trustStates,
          proofs: [],
          activeProof: null,
          comparison: null,
          sourceLabel: `Experiment #${experimentId}`,
        });
      } catch (currentError) {
        setError(errorMessage(currentError));
      }
    }
    void load();
  }, [experimentId]);

  if (error) return <StatusPanel title="Experiment unavailable" message={error} />;
  if (!state?.experimentDetail) return <StatusPanel title="Loading experiment" message="Fetching persisted rounds, hospitals, models, and events." />;
  const detail = state.experimentDetail;
  const run = state.latestRun;
  const siteByHospital = new Map(run?.site_assessments.map((site) => [site.hospital_id, site]));
  const clientByHospitalRound = new Map(run?.client_assessments.map((client) => [`${client.hospital_id}:${client.round_number}`, client]));

  return (
    <div className="space-y-8">
      <CommandHeader state={state} />
      <OverviewMetrics detail={detail} run={run} />
      <RoundMetrics detail={detail} />
      <Card>
        <p className="eyebrow">Rounds</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Aggregation details</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-clinical-muted">
              <tr>
                {["Round", "Clients", "Macro F1", "Recall", "False negatives", "Model hash", "Duration", "Status"].map((heading) => (
                  <th key={heading} className="px-3 py-2">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detail.rounds.map((round) => (
                <tr key={round.id} className="border-t border-clinical-border">
                  <td className="px-3 py-3 font-semibold text-clinical-ink">{round.round_number}</td>
                  <td className="px-3 py-3">{round.participating_client_count}</td>
                  <td className="px-3 py-3">{formatMetric(nestedMetricValue(round.aggregated_metrics, "macro_f1"))}</td>
                  <td className="px-3 py-3">{formatMetric(nestedMetricValue(round.aggregated_metrics, "macro_recall"))}</td>
                  <td className="px-3 py-3">{formatCount(nestedMetricValue(round.aggregated_metrics, "macro_false_negative_count"))}</td>
                  <td className="px-3 py-3 font-mono">{shortHash(round.model_weights_hash)}</td>
                  <td className="px-3 py-3">{round.duration_seconds?.toFixed(2) ?? "n/a"}s</td>
                  <td className="px-3 py-3">{round.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <p className="eyebrow">Hospital Comparison</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Round-0, isolated-local, and final-global performance</h2>
        <p className="mt-2 text-sm leading-6 text-clinical-muted">The hospital update can be trustworthy for aggregation while the global model is unsafe for that hospital deployment. Sentinel separates those decisions.</p>
        <div className="mt-5 grid gap-4">
          {detail.datasets.map((dataset) => {
            const finalMetrics = detail.final_global_metrics[dataset.hospital_code] ?? {};
            const isolated = detail.isolated_local_metrics[dataset.hospital_code] ?? {};
            const round0 = detail.round0_global_metrics[dataset.hospital_code] ?? {};
            const site = siteByHospital.get(dataset.hospital_id);
            const client = clientByHospitalRound.get(`${dataset.hospital_id}:${detail.experiment.current_round}`);
            return (
              <article key={dataset.hospital_id} className="rounded-[16px] border border-clinical-border bg-clinical-frost p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold tracking-[-0.01em] text-clinical-ink">{dataset.hospital_code}</h3>
                    <p className="mt-1 text-sm text-clinical-muted">Original weight {client?.original_sample_weight ?? "n/a"} · multiplier {client?.trust_multiplier ?? "n/a"} · effective weight {client?.effective_aggregation_weight ?? "n/a"}</p>
                  </div>
                  <Badge tone={site ? recommendationTone[site.deployment_recommendation] : "neutral"}>{site?.deployment_recommendation ?? "No site safety"}</Badge>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <MetricBox title="Round 0" metrics={round0} />
                  <MetricBox title="Isolated local" metrics={isolated} />
                  <MetricBox title="Final global" metrics={finalMetrics} />
                </div>
                {dataset.hospital_code === "MEDX-REN-002" ? (
                  <p className="mt-4 rounded-xl border border-med-blue/25 bg-med-blue/10 p-3 text-sm leading-6 text-med-blue">The hospital update was trustworthy, but the global model performed worse than the hospital&apos;s isolated model. Sentinel therefore separated aggregation trust from deployment safety.</p>
                ) : null}
              </article>
            );
          })}
        </div>
      </Card>
      <EventList detail={detail} events={detail.events} />
    </div>
  );
}

export function SentinelOverview() {
  const [state, setState] = useState<DashboardState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadInitialState().then(setState).catch((currentError) => setError(errorMessage(currentError)));
  }, []);

  if (error) return <StatusPanel title="Sentinel unavailable" message={error} />;
  if (!state) return <StatusPanel title="Loading Sentinel" message="Fetching trust states, latest run, and site-safety decisions." />;

  const detail = state.experimentDetail;
  const run = state.latestRun;
  return (
    <div className="space-y-8">
      <Card>
        <p className="eyebrow">Sentinel</p>
        <h1 className="mt-3 max-w-4xl text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.04em] text-clinical-ink md:text-6xl">Autonomous trust and site-safety network</h1>
        <p className="mt-4 max-w-3xl text-[15px] leading-7 text-clinical-muted">Flower protects the data boundary, but it does not decide whether every update or global model is safe. Sentinel inspects, acts and explains before and after aggregation.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-sm font-medium text-clinical-muted">
          {["Perceive", "Assess", "Decide", "Act", "Evaluate", "Reflect", "Record"].map((step, index) => (
            <span key={step} className="rounded-[10px] border border-clinical-border bg-clinical-frost px-3 py-2">{index ? "-> " : ""}{step}</span>
          ))}
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        {detail?.datasets.map((dataset) => {
          const trust = state.trustStates.find((item) => item.hospital_id === dataset.hospital_id);
          const client = run?.client_assessments.find((item) => item.hospital_id === dataset.hospital_id);
          const site = run?.site_assessments.find((item) => item.hospital_id === dataset.hospital_id);
          return <TrustCard key={dataset.hospital_id} dataset={dataset} trust={trust} client={client} site={site} />;
        }) ?? <StatusPanel title="No Sentinel run" message="Run or load a Sentinel-protected experiment to populate hospital trust cards." />}
      </div>
      <DecisionTable detail={detail} run={run} />
      <SiteSafetyPanel detail={detail} run={run} />
      {run ? <LinkCard href={`/sentinel/runs/${run.run.id}`} title="Open latest Sentinel run trace" detail="Inspect autonomous agent events, evidence, decisions, and explanations." /> : null}
    </div>
  );
}

export function SentinelRunInspector({ runId }: { runId: number }) {
  const [run, setRun] = useState<SentinelRunDetail | null>(null);
  const [detail, setDetail] = useState<FederationExperimentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const context = await api.getFederationContext();
        const admin = resolveFederationAdmin(context);
        if (!admin) throw new Error("No federation administrator found");
        const loadedRun = await api.getSentinelRun(admin.id, runId);
        const loadedDetail = await api.getExperimentDetail(admin.id, loadedRun.run.experiment_id);
        setRun(loadedRun);
        setDetail(loadedDetail);
      } catch (currentError) {
        setError(errorMessage(currentError));
      }
    }
    void load();
  }, [runId]);

  if (error) return <StatusPanel title="Sentinel run unavailable" message={error} />;
  if (!run) return <StatusPanel title="Loading Sentinel run" message="Fetching structured autonomous-agent trace." />;

  return (
    <div className="space-y-8">
      <Card>
        <p className="eyebrow">Run Inspector</p>
        <h1 className="mt-3 text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.04em] text-clinical-ink md:text-6xl">Sentinel run #{run.run.id}</h1>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <InfoTile label="Experiment / scenario" value={`#${run.run.experiment_id} / ${run.run.scenario}`} />
          <InfoTile label="Policy / round" value={`${run.run.policy_version} / ${run.run.round_number}`} />
          <InfoTile label="Status / safe outcome" value={`${run.run.status} / ${aggregationOutcomeLabel(run)}`} />
          <InfoTile label="Aggregated model hash" value={shortHash(run.run.aggregated_model_hash)} />
        </div>
      </Card>
      <DecisionTable detail={detail} run={run} />
      <SiteSafetyPanel detail={detail} run={run} />
      <Card>
        <p className="eyebrow">Autonomous Agent Trace</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Perceive to record event timeline</h2>
        <div className="mt-5 space-y-3">
          {run.events.map((event) => (
            <details key={event.id} className="rounded-[16px] border border-clinical-border bg-clinical-frost p-4">
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-clinical-ink">{event.event_type.replaceAll("_", " ")}</p>
                    <p className="text-sm text-clinical-muted">{event.agent_name} · {hospitalCode(detail, event.hospital_id ?? 0)} · {new Date(event.created_at).toLocaleString()}</p>
                  </div>
                  <Badge tone={event.status === "COMPLETED" ? "mint" : event.status === "FAILED" ? "rose" : "amber"}>{event.status}</Badge>
                </div>
              </summary>
              <div className="mt-4 grid gap-3 text-sm leading-6 text-clinical-muted md:grid-cols-2">
                <TraceField label="Observation" value={event.observation} />
                <TraceField label="Decision" value={event.decision} />
                <TraceField label="Action" value={event.action} />
                <TraceField label="Explanation" value={event.explanation} />
              </div>
              <pre className="mt-4 max-h-64 overflow-auto rounded-[12px] bg-clinicalDark-canvas p-3 text-xs text-clinical-frost">{JSON.stringify(event.structured_evidence, null, 2)}</pre>
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}

function DecisionTable({ detail, run }: { detail: FederationExperimentDetail | null; run: SentinelRunDetail | null }) {
  return (
    <Card>
      <p className="eyebrow">Decision Table</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Update trust and aggregation actions</h2>
      <div className="mt-5 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-clinical-muted">
            <tr>
              {["Round", "Hospital", "Integrity", "Trust", "Signals", "Decision", "Original", "Multiplier", "Effective", "Site recommendation", "Explanation"].map((heading) => (
                <th key={heading} className="px-3 py-2">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(run?.client_assessments ?? []).map((client) => {
              const site = run?.site_assessments.find((item) => item.hospital_id === client.hospital_id);
              return (
                <tr key={client.id} className="border-t border-clinical-border align-top">
                  <td className="px-3 py-3">{client.round_number}</td>
                  <td className="px-3 py-3 font-semibold text-clinical-ink">{hospitalCode(detail, client.hospital_id)}</td>
                  <td className="px-3 py-3">{client.integrity_status}</td>
                  <td className="px-3 py-3">{Math.round(client.update_trust_score)}/100</td>
                  <td className="px-3 py-3">{client.flags.length ? client.flags.join(", ") : "none"}</td>
                  <td className="px-3 py-3"><Badge tone={actionTone[client.aggregation_action]}>{client.aggregation_action}</Badge></td>
                  <td className="px-3 py-3">{client.original_sample_weight}</td>
                  <td className="px-3 py-3">{client.trust_multiplier}</td>
                  <td className="px-3 py-3">{client.effective_aggregation_weight}</td>
                  <td className="px-3 py-3">{site ? <Badge tone={recommendationTone[site.deployment_recommendation]}>{site.deployment_recommendation}</Badge> : "n/a"}</td>
                  <td className="px-3 py-3 text-clinical-muted">{client.explanation}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!run ? <p className="mt-4 text-sm text-clinical-muted">No Sentinel run has been persisted yet.</p> : null}
    </Card>
  );
}

function SiteSafetyPanel({ detail, run }: { detail: FederationExperimentDetail | null; run: SentinelRunDetail | null }) {
  return (
    <Card>
      <p className="eyebrow">Site Safety</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Deployment recommendations are separate from update trust</h2>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {(run?.site_assessments ?? []).map((site) => (
          <article key={site.id} className="rounded-[16px] border border-clinical-border bg-clinical-frost p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="font-semibold text-clinical-ink">{hospitalCode(detail, site.hospital_id)}</h3>
              <Badge tone={recommendationTone[site.deployment_recommendation]}>{site.deployment_recommendation}</Badge>
            </div>
            <dl className="mt-4 grid gap-2 text-sm">
              <Stat label="Site-safety score" value={`${Math.round(site.site_safety_score)}/100`} />
        <Stat label="Global recall" value={formatMetric(metricValue(site.global_metrics, "recall"))} />
        <Stat label="Local recall" value={formatMetric(metricValue(site.isolated_local_metrics, "recall"))} />
              <Stat label="False-negative delta" value={String(site.false_negative_delta)} />
            </dl>
            <p className="mt-4 text-sm leading-6 text-clinical-muted">{site.explanation}</p>
            <p className="mt-3 rounded-[12px] border border-clinical-border bg-clinical-surface p-3 text-sm text-clinical-muted">Fallback: {site.fallback_recommendation}</p>
          </article>
        ))}
      </div>
    </Card>
  );
}

function TrustCard({ dataset, trust, client, site }: { dataset: FederationDataset; trust?: HospitalTrustState; client?: SentinelClientAssessment; site?: SentinelSiteAssessment }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-clinical-ink">{dataset.hospital_code}</h2>
          <p className="text-sm text-clinical-muted">{dataset.hospital_name}</p>
        </div>
        <Badge tone={client ? actionTone[client.aggregation_action] : "neutral"}>{client?.aggregation_action ?? trust?.last_decision ?? "Pending"}</Badge>
      </div>
      <div className="mt-5 grid gap-3">
        <InfoTile label="Update trust score" value={`${Math.round(client?.update_trust_score ?? trust?.rolling_trust_score ?? 0)}/100`} />
        <InfoTile label="Site-safety score" value={`${Math.round(site?.site_safety_score ?? 0)}/100`} />
        <InfoTile label="Deployment recommendation" value={site?.deployment_recommendation ?? "Pending"} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
        <Stat label="Accepted" value={String(trust?.accepted_count ?? 0)} />
        <Stat label="Downweighted" value={String(trust?.downweighted_count ?? 0)} />
        <Stat label="Quarantined" value={String(trust?.quarantined_count ?? 0)} />
      </dl>
      <p className="mt-4 text-sm text-clinical-muted">Recent signals: {client?.flags.length ? client.flags.join(", ") : "none"}</p>
      <p className="mt-2 text-xs text-clinical-muted">Last assessment: {trust ? new Date(trust.updated_at).toLocaleString() : "not yet assessed"}</p>
    </Card>
  );
}

function EventList({ detail, events }: { detail: FederationExperimentDetail; events: Array<{ id: number; title: string; detail: string; event_type: string; status: string; created_at: string }> }) {
  return (
    <Card>
      <p className="eyebrow">Events</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">Federation event timeline</h2>
      <div className="mt-5 space-y-3">
        {events.map((event) => {
          const lifecycleLabel = lifecycleStatus(detail, event.status, event.event_type);
          return (
            <div key={event.id} className="rounded-[12px] border border-clinical-border bg-clinical-frost p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-semibold text-clinical-ink">{event.title}</p>
                <Badge tone={lifecycleBadgeTone(lifecycleLabel)}>{lifecycleLabel}</Badge>
              </div>
              <p className="mt-1 text-sm text-clinical-muted">{event.event_type} · {new Date(event.created_at).toLocaleString()}</p>
              <p className="mt-2 text-sm text-clinical-muted">{event.detail}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function StatusPanel({ title, message }: { title: string; message: string }) {
  return (
    <Card>
      <h1 className="text-3xl font-semibold tracking-[-0.03em] text-clinical-ink">{title}</h1>
      <p className="mt-3 text-clinical-muted">{message}</p>
    </Card>
  );
}

function EmptyRunState({ onPoison, running }: { onPoison: () => void; running: boolean }) {
  return (
    <Card>
      <h2 className="text-2xl font-semibold tracking-[-0.02em] text-clinical-ink">No persisted Sentinel run yet</h2>
      <p className="mt-3 max-w-2xl text-clinical-muted">Run the deterministic poisoning comparison to create a real Flower/Sentinel proof without faking dashboard data.</p>
      <button type="button" disabled={running} onClick={onPoison} className="clinical-button-primary mt-5 disabled:opacity-60">
        {running ? "Running..." : "Run Poisoning Comparison"}
      </button>
    </Card>
  );
}

function BoundaryColumn({ title, items, tone }: { title: string; items: string[]; tone: "mint" | "blue" | "amber" }) {
  return (
    <div className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
      <Badge tone={tone}>{title}</Badge>
      <ul className="mt-4 grid gap-2 text-sm text-clinical-muted">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function LinkCard({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <Link href={href} className="surface block p-5 transition hover:border-clinical-blue hover:bg-clinical-frost">
      <p className="text-lg font-semibold tracking-[-0.01em] text-clinical-ink">{title}</p>
      <p className="mt-2 text-sm leading-6 text-clinical-muted">{detail}</p>
    </Link>
  );
}

function ComparisonPanel({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <div className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
      <h3 className="text-lg font-semibold tracking-[-0.01em] text-clinical-ink">{title}</h3>
      <dl className="mt-4 grid gap-3">
        {rows.map(([label, value]) => (
          <Stat key={label} label={label} value={value} />
        ))}
      </dl>
    </div>
  );
}

function MetricBox({ title, metrics }: { title: string; metrics: Record<string, unknown> }) {
  return (
    <div className="rounded-[12px] border border-clinical-border bg-clinical-surface p-3">
      <p className="font-semibold text-clinical-ink">{title}</p>
      <dl className="mt-3 grid gap-2 text-sm">
        <Stat label="F1" value={formatMetric(metricValue(metrics, "f1"))} />
        <Stat label="Recall" value={formatMetric(metricValue(metrics, "recall"))} />
        <Stat label="False negatives" value={formatCount(metricValue(metrics, "false_negative_count"))} />
      </dl>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] border border-clinical-border bg-clinical-frost p-4">
      <p className="text-sm font-medium text-clinical-muted">{label}</p>
      <p className="mt-2 break-words text-xl font-semibold tracking-[-0.02em] text-clinical-ink">{value}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-clinical-muted">{label}</dt>
      <dd className="mt-1 break-words font-semibold text-clinical-ink">{value}</dd>
    </div>
  );
}

function TraceField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[12px] border border-clinical-border bg-clinical-surface p-3">
      <p className="text-xs font-medium text-clinical-muted">{label}</p>
      <p className="mt-2">{value}</p>
    </div>
  );
}
