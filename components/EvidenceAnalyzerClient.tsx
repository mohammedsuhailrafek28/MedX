"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { FlowStrip } from "@/components/FlowStrip";
import { MotionCard } from "@/components/MotionCard";
import {
  analyzeEvidenceSignals,
  generateEvidenceActionPlan,
  parseEvidenceContent,
  type ActionPlanTask,
  type EvidenceReviewResult,
  type ParsedEvidenceSignals
} from "@/lib/evidence-processing";

export type SampleArtifact = {
  filename: string;
  title: string;
  content: string;
};

type AnalysisState = {
  filename: string;
  content: string;
  signals: ParsedEvidenceSignals;
  review: EvidenceReviewResult | null;
  plan: ActionPlanTask[];
  liveArtifactId?: number;
  liveReviewId?: number;
  persistenceStatus?: "idle" | "persisting" | "persisted" | "unavailable";
};

const apiBase = process.env.NEXT_PUBLIC_MEDX_API_URL ?? "http://127.0.0.1:8000";

export function EvidenceAnalyzerClient({ samples }: { samples: SampleArtifact[] }) {
  const [selectedSample, setSelectedSample] = useState(samples[0]?.filename ?? "");
  const [analysis, setAnalysis] = useState<AnalysisState | null>(null);
  const [error, setError] = useState("");
  const [processingStage, setProcessingStage] = useState("");

  const selected = useMemo(
    () => samples.find((sample) => sample.filename === selectedSample) ?? samples[0],
    [samples, selectedSample]
  );

  function analyzeContent(filename: string, content: string) {
    try {
      const signals = parseEvidenceContent(content, filename);
      setAnalysis({ filename, content, signals, review: null, plan: [], persistenceStatus: "idle" });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to parse artifact.");
    }
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    if (!/\.(md|txt|csv|json)$/i.test(file.name)) {
      setError("Only .md, .txt, .csv, and .json artifacts are supported.");
      return;
    }
    if (file.size === 0) {
      setError("Empty artifacts are not accepted.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Artifacts over 5 MB are not accepted in this local demo.");
      return;
    }
    analyzeContent(file.name, await file.text());
  }

  async function generateReview() {
    if (!analysis) return;
    const review = analyzeEvidenceSignals(analysis.signals);
    setProcessingStage("Analyzing artifact...");
    setAnalysis({ ...analysis, review, plan: [], persistenceStatus: "persisting" });

    try {
      setProcessingStage("Persisting review...");
      const form = new FormData();
      form.append("file", new File([analysis.content], analysis.filename, { type: "text/plain" }));
      const uploadResponse = await fetch(`${apiBase}/api/artifacts/upload`, { method: "POST", body: form });
      if (!uploadResponse.ok) throw new Error("Upload failed");
      const artifact = (await uploadResponse.json()) as { id: number };
      const reviewResponse = await fetch(`${apiBase}/api/artifacts/${artifact.id}/analyze`, { method: "POST" });
      if (!reviewResponse.ok) throw new Error("Analysis failed");
      const persistedReview = (await reviewResponse.json()) as { id: number };
      setAnalysis((current) =>
        current
          ? {
              ...current,
              review,
              liveArtifactId: artifact.id,
              liveReviewId: persistedReview.id,
              persistenceStatus: "persisted"
            }
          : current
      );
    } catch {
      setAnalysis((current) => (current ? { ...current, review, persistenceStatus: "unavailable" } : current));
    } finally {
      setProcessingStage("");
    }
  }

  async function generatePlan() {
    if (!analysis?.review) return;
    const plan = generateEvidenceActionPlan(analysis.review);
    setProcessingStage("Planning actions...");
    setAnalysis({ ...analysis, plan });

    if (analysis.liveReviewId) {
      try {
        setProcessingStage("Persisting action plan...");
        await fetch(`${apiBase}/api/evidence-reviews/${analysis.liveReviewId}/action-plan`, { method: "POST" });
      } catch {
        setError("Local action plan generated. Backend action-plan persistence is unavailable.");
      } finally {
        setProcessingStage("");
      }
    } else {
      setProcessingStage("");
    }
  }

  return (
    <div className="mt-10 grid gap-6">
      <section className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
        <MotionCard className="border-med-mint/25">
          <Badge tone="mint">Step 1</Badge>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone="neutral">Demo Interaction</Badge>
            <Badge tone="amber">Research Only</Badge>
          </div>
          <h2 className="mt-4 text-3xl font-black text-white">Upload or choose a FedMed artifact.</h2>
          <p className="mt-3 text-sm leading-6 text-white/68">
            MedX treats artifacts as text, detects evidence signals, and never executes uploaded content.
          </p>
          <label className="mt-6 grid gap-2 text-sm font-bold text-white/70">
            Upload artifact
            <input
              type="file"
              accept=".md,.txt,.csv,.json"
              onChange={(event) => handleUpload(event.target.files?.[0])}
              className="min-h-12 rounded-lg border border-white/10 bg-night/70 px-4 py-3 text-white file:mr-4 file:rounded-lg file:border-0 file:bg-med-mint file:px-4 file:py-2 file:text-sm file:font-black file:text-night"
            />
          </label>
        </MotionCard>

        <MotionCard className="border-med-blue/25">
          <Badge tone="blue">Use sample FedMed artifact</Badge>
          <h2 className="mt-4 text-3xl font-black text-white">Run the demo without uploading.</h2>
          <label className="mt-6 grid gap-2 text-sm font-bold text-white/70">
            Sample artifact
            <select
              value={selectedSample}
              onChange={(event) => setSelectedSample(event.target.value)}
              className="min-h-12 rounded-lg border border-white/10 bg-night/70 px-4 py-3 text-white outline-none transition focus:border-med-mint"
            >
              {samples.map((sample) => (
                <option key={sample.filename} value={sample.filename}>
                  {sample.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => selected && analyzeContent(selected.filename, selected.content)}
            className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night"
          >
            Use Sample FedMed Artifact
          </button>
        </MotionCard>
      </section>

      {error && (
        <div className="rounded-lg border border-med-rose/35 bg-med-rose/10 p-5 text-sm font-bold text-med-rose">
          {error}
        </div>
      )}

      {analysis && (
        <>
          <FlowStrip steps={["Artifact", "Parser", "Evidence Review"]} />
          <DetectedSignals analysis={analysis} />
          <section className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
            <MotionCard>
              <Badge tone="amber">Step 3</Badge>
              <h2 className="mt-4 text-3xl font-black text-white">Generate Evidence Review</h2>
              <p className="mt-3 text-sm leading-6 text-white/68">
                The review is deterministic: MedX applies explicit rules to detected artifact signals.
              </p>
              <button
                type="button"
                onClick={generateReview}
                className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night"
              >
                {processingStage || "Analyze Evidence"}
              </button>
            </MotionCard>
            {analysis.review ? <ReviewCard review={analysis.review} onGeneratePlan={generatePlan} /> : <EmptyState label="Evidence review pending" />}
          </section>
          {analysis.plan.length > 0 && <ActionPlan tasks={analysis.plan} />}
        </>
      )}
    </div>
  );
}

function DetectedSignals({ analysis }: { analysis: AnalysisState }) {
  const metricEntries = Object.entries(analysis.signals.metrics);
  return (
    <section className="rounded-lg border border-white/10 bg-white/[0.035] p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge tone="mint">Step 2</Badge>
          <h2 className="mt-4 text-3xl font-black text-white">Detected content</h2>
          <p className="mt-2 text-sm text-white/55">{analysis.filename}</p>
        </div>
        <Badge tone="neutral">Local deterministic parser</Badge>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <SignalGroup title="Metrics" items={metricEntries.map(([key, values]) => `${key}: ${values.slice(0, 3).join(", ")}`)} />
        <SignalGroup title="Privacy" items={analysis.signals.privacySignals} />
        <SignalGroup title="Explainability" items={analysis.signals.explainabilitySignals} />
        <SignalGroup title="Limitations" items={[...analysis.signals.calibrationSignals, ...analysis.signals.readinessSignals]} />
      </div>
    </section>
  );
}

function ReviewCard({ review, onGeneratePlan }: { review: EvidenceReviewResult; onGeneratePlan: () => void }) {
  const rows = [
    ["Evidence Strength", review.evidenceStrength],
    ["Privacy Status", review.privacyStatus],
    ["Explainability Status", review.explainabilityStatus],
    ["Calibration Status", review.calibrationStatus],
    ["Clinical Validation", review.clinicalValidationStatus],
    ["Deployment Readiness", review.deploymentReadiness],
    ["Confidence", `${review.confidence}%`]
  ];

  return (
    <MotionCard className="border-med-mint/25">
      <Badge tone="mint">Evidence Review</Badge>
      <div className="mt-3 flex flex-wrap gap-2">
        <Badge tone="neutral">Deterministic Analysis</Badge>
        <Badge tone="amber">Human Review Required</Badge>
      </div>
      <div className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 border-b border-white/10 p-3 last:border-b-0">
            <span className="text-sm text-white/55">{label}</span>
            <span className="text-right text-sm font-black text-white">{value}</span>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm leading-6 text-white/68">{review.recommendation}</p>
      <button
        type="button"
        onClick={onGeneratePlan}
        className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-med-blue/35 bg-med-blue/10 px-5 text-sm font-black text-med-blue"
      >
        Generate Action Plan
      </button>
      <FlowStrip steps={["Evidence Review", "Planner", "Action Plan"]} tone="blue" />
    </MotionCard>
  );
}

function ActionPlan({ tasks }: { tasks: ActionPlanTask[] }) {
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="blue">Step 5</Badge>
          <h2 className="mt-4 text-3xl font-black text-white">Deterministic action plan</h2>
        </div>
        <Badge tone="amber">Human review required</Badge>
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {tasks.map((task) => (
          <MotionCard key={task.title}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-black uppercase tracking-normal text-white/45">Priority {task.priority}</p>
              <Badge tone={toneForSeverity(task.severity)}>{task.severity}</Badge>
            </div>
            <h3 className="mt-3 text-2xl font-black text-white">{task.title}</h3>
            <PlanningRow label="Reason" value={task.reason} />
            <PlanningRow label="Recommended Action" value={task.recommendedAction} />
            <PlanningRow label="Expected Outcome" value={task.expectedOutcome} />
          </MotionCard>
        ))}
      </div>
      <Link
        href="/evidence/history"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night"
      >
        View Evidence History
      </Link>
    </section>
  );
}

function SignalGroup({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-white/10 bg-night/45 p-4">
      <p className="text-sm font-black text-white">{title}</p>
      <div className="mt-3 grid gap-2">
        {items.length ? (
          items.map((item) => (
            <div key={item} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/70">
              {item}
            </div>
          ))
        ) : (
          <p className="text-sm text-white/45">Unavailable</p>
        )}
      </div>
    </div>
  );
}

function PlanningRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.035] p-3">
      <p className="text-xs font-black uppercase tracking-normal text-white/40">{label}</p>
      <p className="mt-2 text-sm font-bold leading-6 text-white/74">{value}</p>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="surface-soft grid min-h-64 place-items-center p-8 text-center">
      <div>
        <Badge tone="neutral">{label}</Badge>
        <p className="mt-4 max-w-xl text-sm leading-6 text-white/62">
          MedX will only generate a review after artifact signals are detected and the analyzer is run.
        </p>
      </div>
    </div>
  );
}

function toneForSeverity(severity: ActionPlanTask["severity"]) {
  if (severity === "Critical") return "rose";
  if (severity === "High") return "amber";
  if (severity === "Medium") return "blue";
  return "mint";
}
