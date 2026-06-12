"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/Badge";
import { FlowStrip } from "@/components/FlowStrip";
import type { Workspace } from "@/lib/product-platform";

type WorkspaceMonitorProps = {
  workspace: Workspace;
};

type RiskLevel = "Low" | "Medium" | "High";

type Disruption = {
  title: string;
  description: string;
  health: number;
  risk: RiskLevel;
  severity: "Medium" | "High";
  actions: string[];
};

const initialHealth = 92;

const disruptions: Disruption[] = [
  {
    title: "Evidence Report Stale",
    description: "Latest benchmark report is outdated.",
    health: 81,
    risk: "Medium",
    severity: "Medium",
    actions: [
      "Request updated benchmark",
      "Generate evidence package",
      "Review monitoring artifacts"
    ]
  },
  {
    title: "Model Drift Signal",
    description: "Prediction behavior changed.",
    health: 74,
    risk: "Medium",
    severity: "Medium",
    actions: [
      "Review monitoring artifacts",
      "Re-run calibration study",
      "Request clinician review"
    ]
  },
  {
    title: "Explainability Review Missing",
    description: "Required review artifacts unavailable.",
    health: 78,
    risk: "Medium",
    severity: "Medium",
    actions: [
      "Schedule explainability review",
      "Generate evidence package",
      "Request clinician review"
    ]
  },
  {
    title: "Privacy Documentation Gap",
    description: "Audit information incomplete.",
    health: 70,
    risk: "High",
    severity: "High",
    actions: [
      "Flag privacy documentation gap",
      "Document privacy workflow",
      "Generate evidence package"
    ]
  }
];

const monitorStages = [
  "Detecting issue...",
  "Assessing impact...",
  "Prioritizing response...",
  "Generating mitigation plan..."
];

const monitorTimeline = [
  "Issue detected",
  "Risk assessed",
  "Workspace health updated",
  "Recommendations generated",
  "Human review requested"
];

export function WorkspaceMonitor({ workspace }: WorkspaceMonitorProps) {
  const [disruption, setDisruption] = useState<Disruption | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [stageIndex, setStageIndex] = useState(-1);
  const health = isComplete && disruption ? disruption.health : initialHealth;
  const risk = isComplete && disruption ? disruption.risk : "Low";
  const status = health >= 90 ? "Healthy" : health >= 75 ? "Attention Required" : "High Risk";
  const meterTone = health >= 90 ? "bg-med-mint" : health >= 75 ? "bg-med-amber" : "bg-med-rose";
  const selectedActions = useMemo(() => disruption?.actions ?? [], [disruption]);

  useEffect(() => {
    if (!isProcessing) return;

    setIsComplete(false);
    setStageIndex(0);

    const timers = monitorStages.map((_, index) =>
      window.setTimeout(() => {
        setStageIndex(index);
      }, index * 750)
    );

    const completionTimer = window.setTimeout(() => {
      setStageIndex(monitorStages.length - 1);
      setIsProcessing(false);
      setIsComplete(true);
    }, 3000);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(completionTimer);
    };
  }, [isProcessing]);

  function injectDisruption() {
    const next = disruptions[Math.floor(Math.random() * disruptions.length)];
    setDisruption(next);
    setIsProcessing(true);
    setIsComplete(false);
  }

  function resetSimulation() {
    setDisruption(null);
    setIsProcessing(false);
    setIsComplete(false);
    setStageIndex(-1);
  }

  const activeTimelineIndex = isComplete
    ? monitorTimeline.length - 1
    : Math.min(Math.max(stageIndex + 1, 0), monitorTimeline.length - 1);

  return (
    <section className="mt-14 rounded-lg border border-med-blue/25 bg-med-blue/10 p-5 md:p-7">
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="blue">Workspace Monitor</Badge>
            <Badge tone="neutral">Deterministic disruption simulation</Badge>
            <Badge tone="amber">Human Review Required</Badge>
          </div>
          <h2 className="mt-4 text-3xl font-black text-white">Detect, evaluate, respond, and escalate.</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
            MedX simulates how a healthcare AI workspace reacts when evidence, privacy, explainability, or model
            behavior changes. This is a product demonstration, not live monitoring.
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-night/45 p-4">
          <FlowStrip steps={["Disruption", "Monitor", "Mitigation"]} tone="blue" />
          <div className="grid gap-3 sm:grid-cols-3">
            <MonitorMetric label="Workspace Health" value={String(health)} tone={riskTone(risk)} />
            <MonitorMetric label="Status" value={status} tone={health >= 90 ? "mint" : health >= 75 ? "amber" : "rose"} />
            <MonitorMetric label="Risk Level" value={risk} tone={riskTone(risk)} />
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className={`h-full rounded-full ${meterTone}`}
              initial={{ width: "92%" }}
              animate={{ width: `${health}%` }}
              transition={{ duration: 0.55, ease: "easeOut" }}
            />
          </div>

          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
            <StatusRow label="Evidence Status" value={isComplete ? "Needs Review" : "Current"} />
            <StatusRow label="Model Status" value={isComplete ? "Under Review" : "Stable"} />
            <StatusRow label="Human Review" value={isComplete ? "Recommended" : "Not Required"} />
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={injectDisruption}
              disabled={isProcessing}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90 disabled:cursor-wait disabled:opacity-75"
            >
              {isProcessing ? "Injecting Disruption" : "Inject Disruption"}
            </button>
            <button
              type="button"
              onClick={resetSimulation}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/15 px-5 text-sm font-black text-white/75 transition hover:border-white/30 hover:bg-white/5"
            >
              Reset Simulation
            </button>
          </div>
        </div>
      </div>

      {(isProcessing || isComplete) && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <MonitorTimeline activeIndex={activeTimelineIndex} complete={isComplete} />
          <div className="rounded-lg border border-white/10 bg-night/45 p-5">
            {disruption && (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow">Detected Event</p>
                    <h3 className="mt-3 text-3xl font-black text-white">{disruption.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-white/66">{disruption.description}</p>
                  </div>
                  <Badge tone={riskTone(disruption.risk)}>{disruption.severity} Severity</Badge>
                </div>

                <ProcessingStages activeIndex={stageIndex} complete={isComplete} />

                {isComplete && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="mt-5 grid gap-5"
                  >
                    <RecommendedActions actions={selectedActions} />
                    <HumanReviewCard />
                    <AgentNotes workspaceName={workspace.name} />
                  </motion.div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function MonitorMetric({ label, value, tone }: { label: string; value: string; tone: "mint" | "amber" | "rose" }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
      <p className="text-xs font-black uppercase tracking-normal text-white/40">{label}</p>
      <p className={`mt-2 text-3xl font-black ${toneText(tone)}`}>{value}</p>
    </div>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
      <p className="text-xs font-black uppercase tracking-normal text-white/40">{label}</p>
      <p className="mt-2 font-black text-white">{value}</p>
    </div>
  );
}

function MonitorTimeline({ activeIndex, complete }: { activeIndex: number; complete: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-night/45 p-5">
      <p className="eyebrow">Workspace Timeline</p>
      <div className="mt-5 grid gap-3">
        {monitorTimeline.map((label, index) => {
          const reached = complete || index <= activeIndex;

          return (
            <motion.div
              key={label}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: reached ? 1 : 0.35 }}
              transition={{ duration: 0.2 }}
              className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.04] p-3"
            >
              <span className="text-sm font-black text-white">{label}</span>
              <Badge tone={reached ? "mint" : "neutral"}>{reached ? "Done" : "Queued"}</Badge>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function ProcessingStages({ activeIndex, complete }: { activeIndex: number; complete: boolean }) {
  return (
    <div className="mt-5">
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-med-mint"
          initial={{ width: "0%" }}
          animate={{ width: complete ? "100%" : `${Math.max(18, (activeIndex + 1) * 25)}%` }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        />
      </div>
      <div className="mt-4 grid gap-2">
        {monitorStages.map((stage, index) => (
          <motion.div
            key={stage}
            initial={{ opacity: 0.35, x: -6 }}
            animate={{
              opacity: index <= activeIndex || complete ? 1 : 0.35,
              x: index <= activeIndex || complete ? 0 : -6
            }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
          >
            <span className="text-sm font-bold text-white/75">{stage}</span>
            <span className="text-xs font-black uppercase tracking-normal text-med-mint">
              {index < activeIndex || complete ? "Done" : index === activeIndex ? "Active" : "Queued"}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function RecommendedActions({ actions }: { actions: string[] }) {
  return (
    <div className="rounded-lg border border-med-mint/20 bg-med-mint/10 p-5">
      <p className="text-xl font-black text-white">Recommended Actions</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {actions.map((action) => (
          <div key={action} className="rounded-lg border border-white/10 bg-night/45 p-4">
            <p className="text-sm font-black leading-6 text-white">{action}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function HumanReviewCard() {
  return (
    <div className="rounded-lg border border-med-amber/25 bg-med-amber/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xl font-black text-white">Human Review Recommended</p>
        <Badge tone="amber">Escalate</Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-white/70">
        Autonomous systems should escalate uncertainty instead of hiding it.
      </p>
    </div>
  );
}

function AgentNotes({ workspaceName }: { workspaceName: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
      <p className="text-xl font-black text-white">Agent Notes</p>
      <p className="mt-3 text-sm leading-6 text-white/68">
        MedX detected a reduction in {workspaceName} workspace health. Current evidence supports technical review.
        Additional validation and human review are recommended before advancing readiness.
      </p>
    </div>
  );
}

function riskTone(risk: RiskLevel) {
  if (risk === "High") return "rose";
  if (risk === "Medium") return "amber";
  return "mint";
}

function toneText(tone: "mint" | "amber" | "rose") {
  if (tone === "rose") return "text-med-rose";
  if (tone === "amber") return "text-med-amber";
  return "text-med-mint";
}
