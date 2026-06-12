"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";

type EvidenceHistoryItem = {
  artifact_id: number;
  review_id: number;
  filename: string;
  artifact_type: string;
  source: string;
  review_timestamp: string;
  evidence_strength: string;
  privacy_status: string;
  deployment_readiness: string;
  confidence: number;
  action_count: number;
};

type ActionPlanItem = {
  id: number;
  review_id: number;
  priority: number;
  severity: string;
  title: string;
  reason: string;
  recommended_action: string;
  expected_outcome: string;
};

const apiBase = process.env.NEXT_PUBLIC_MEDX_API_URL ?? "http://127.0.0.1:8000";

export function EvidenceHistoryClient() {
  const [items, setItems] = useState<EvidenceHistoryItem[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "unavailable">("loading");
  const [selectedReview, setSelectedReview] = useState<EvidenceHistoryItem | null>(null);
  const [actionPlans, setActionPlans] = useState<Record<number, ActionPlanItem[]>>({});

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3500);

    fetch(`${apiBase}/api/evidence-history`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("History unavailable");
        return response.json() as Promise<EvidenceHistoryItem[]>;
      })
      .then((history) => {
        setItems(history);
        setStatus(history.length ? "ready" : "empty");
      })
      .catch(() => setStatus("unavailable"))
      .finally(() => window.clearTimeout(timeout));

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [item.filename, item.evidence_strength, item.privacy_status, item.deployment_readiness, item.source]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [items, query]);

  async function openActionPlan(reviewId: number) {
    if (actionPlans[reviewId]) return;
    const response = await fetch(`${apiBase}/api/action-plans/${reviewId}`);
    if (!response.ok) return;
    const plan = (await response.json()) as ActionPlanItem[];
    setActionPlans((current) => ({ ...current, [reviewId]: plan }));
  }

  return (
    <div className="mt-10 grid gap-6">
      <div className="surface-soft grid gap-4 p-5 lg:grid-cols-[1fr_auto] lg:items-center">
        <label className="grid gap-2 text-sm font-bold text-white/70">
          Search evidence history
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try: ChestMNIST, Strong, Research Only"
            className="min-h-12 rounded-lg border border-white/10 bg-night/70 px-4 py-3 text-white outline-none transition focus:border-med-mint"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Badge tone={status === "ready" ? "mint" : status === "unavailable" ? "rose" : "amber"}>
            {status === "loading" ? "Loading" : status === "ready" ? "PostgreSQL connected" : status === "empty" ? "No records yet" : "Backend unavailable"}
          </Badge>
          <Badge tone="neutral">Deterministic history</Badge>
        </div>
      </div>

      {status === "ready" && filtered.length > 0 ? (
        <div className="grid gap-5">
          {filtered.map((item) => (
            <MotionCard key={`${item.artifact_id}-${item.review_id}`}>
              <div className="grid gap-5 xl:grid-cols-[1fr_auto] xl:items-start">
                <div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone="mint">{item.evidence_strength}</Badge>
                    <Badge tone="blue">{item.privacy_status}</Badge>
                    <Badge tone="amber">{item.deployment_readiness}</Badge>
                    <Badge tone="neutral">Human Review Required</Badge>
                  </div>
                  <h2 className="mt-4 text-2xl font-black text-white">{item.filename}</h2>
                  <p className="mt-2 text-sm text-white/52">
                    Reviewed {new Date(item.review_timestamp).toLocaleString()} · Source: {item.source}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedReview(item)}
                    className="inline-flex min-h-11 items-center rounded-lg bg-med-mint px-4 text-sm font-black text-night"
                  >
                    Open Review
                  </button>
                  <button
                    type="button"
                    onClick={() => openActionPlan(item.review_id)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-med-blue/35 bg-med-blue/10 px-4 text-sm font-black text-med-blue"
                  >
                    Open Action Plan
                  </button>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <HistoryMetric label="Artifact" value={`#${item.artifact_id}`} />
                <HistoryMetric label="Review" value={`#${item.review_id}`} />
                <HistoryMetric label="Confidence" value={`${item.confidence}%`} />
                <HistoryMetric label="Actions" value={String(item.action_count)} />
                <HistoryMetric label="Type" value={item.artifact_type} />
              </div>
              {selectedReview?.review_id === item.review_id && (
                <div className="mt-5 rounded-lg border border-med-mint/20 bg-med-mint/10 p-5">
                  <p className="text-lg font-black text-white">Evidence Review</p>
                  <p className="mt-3 text-sm leading-6 text-white/70">
                    Evidence strength is {item.evidence_strength}. Privacy status is {item.privacy_status}. Deployment readiness remains {item.deployment_readiness}. This is not clinical validation.
                  </p>
                </div>
              )}
              {actionPlans[item.review_id] && (
                <div className="mt-5 grid gap-3 lg:grid-cols-2">
                  {actionPlans[item.review_id].map((task) => (
                    <div key={task.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
                      <Badge tone={task.severity === "Critical" ? "rose" : task.severity === "High" ? "amber" : "blue"}>
                        Priority {task.priority}: {task.severity}
                      </Badge>
                      <p className="mt-3 text-lg font-black text-white">{task.title}</p>
                      <p className="mt-2 text-sm leading-6 text-white/62">{task.recommended_action}</p>
                    </div>
                  ))}
                </div>
              )}
            </MotionCard>
          ))}
        </div>
      ) : (
        <div className="surface-soft grid min-h-80 place-items-center p-8 text-center">
          <div>
            <Badge tone={status === "unavailable" ? "rose" : "amber"}>
              {status === "unavailable" ? "PostgreSQL history unavailable" : "No evidence history yet"}
            </Badge>
            <h2 className="mt-4 text-3xl font-black text-white">
              {status === "unavailable" ? "Start the backend to view persisted evidence." : "Analyze an artifact to create history."}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/62">
              Evidence history appears after the PostgreSQL-backed API processes an artifact, generates a review, and creates an action plan.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function HistoryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
      <p className="text-xs font-black uppercase tracking-normal text-white/40">{label}</p>
      <p className="mt-2 truncate text-sm font-black text-white">{value}</p>
    </div>
  );
}
