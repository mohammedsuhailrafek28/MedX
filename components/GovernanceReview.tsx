"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/Badge";
import { FlowStrip } from "@/components/FlowStrip";
import type { RegistryModel } from "@/lib/product-platform";

type GovernanceReviewProps = {
  model: RegistryModel;
};

const reviewStages = [
  "Reviewing evidence...",
  "Checking privacy posture...",
  "Assessing explainability...",
  "Generating recommendation..."
];

const reviewTimeline = [
  ["Evidence Review", "pass"],
  ["Privacy Review", "pass"],
  ["Explainability Review", "pass"],
  ["Compliance Review", "review"],
  ["Deployment Review", "review"],
  ["Recommendation Generated", "pass"]
] as const;

const actionStages = [
  "Analyzing review findings...",
  "Prioritizing gaps...",
  "Preparing recommendations...",
  "Generating action roadmap..."
];

const actionTimeline = [
  "Gap detected",
  "Risk assessed",
  "Priorities generated",
  "Action plan created"
];

export function GovernanceReview({ model }: GovernanceReviewProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [stageIndex, setStageIndex] = useState(-1);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isPlanComplete, setIsPlanComplete] = useState(false);
  const [planStageIndex, setPlanStageIndex] = useState(-1);
  const review = useMemo(() => buildGovernanceReview(model), [model]);
  const actionPlan = useMemo(() => buildActionPlan(model, review), [model, review]);

  useEffect(() => {
    if (!isGenerating) return;

    setIsComplete(false);
    setStageIndex(0);
    setIsPlanning(false);
    setIsPlanComplete(false);
    setPlanStageIndex(-1);

    const timers = reviewStages.map((_, index) =>
      window.setTimeout(() => {
        setStageIndex(index);
      }, index * 650)
    );

    const completionTimer = window.setTimeout(() => {
      setStageIndex(reviewStages.length - 1);
      setIsGenerating(false);
      setIsComplete(true);
    }, 2700);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(completionTimer);
    };
  }, [isGenerating]);

  useEffect(() => {
    if (!isPlanning) return;

    setIsPlanComplete(false);
    setPlanStageIndex(0);

    const timers = actionStages.map((_, index) =>
      window.setTimeout(() => {
        setPlanStageIndex(index);
      }, index * 650)
    );

    const completionTimer = window.setTimeout(() => {
      setPlanStageIndex(actionStages.length - 1);
      setIsPlanning(false);
      setIsPlanComplete(true);
    }, 2700);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(completionTimer);
    };
  }, [isPlanning]);

  const activeTimelineIndex = isComplete
    ? reviewTimeline.length - 1
    : Math.min(Math.max(stageIndex + 1, 0), reviewTimeline.length - 1);

  return (
    <section className="mt-10 rounded-lg border border-med-mint/25 bg-med-mint/10 p-5 md:p-7">
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="mint">Autonomous Governance Review</Badge>
            <Badge tone="neutral">Deterministic MVP workflow</Badge>
            <Badge tone="amber">Human Review Required</Badge>
          </div>
          <h2 className="mt-4 text-3xl font-black text-white">Generate a structured governance recommendation.</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
            MedX synthesizes existing model metadata into a review report for evidence, privacy, explainability,
            compliance, and deployment readiness. No APIs, no LLMs, and no clinical decisioning.
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-night/45 p-4">
          <FlowStrip steps={["Model Metadata", "Governance Review", "Recommendation"]} />
          <button
            type="button"
            onClick={() => {
              setIsGenerating(true);
              setIsComplete(false);
            }}
            disabled={isGenerating}
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90 disabled:cursor-wait disabled:opacity-80 sm:w-auto"
          >
            <ShieldBrainIcon />
            {isGenerating ? "Generating Governance Review" : "Generate Governance Review"}
          </button>

          {(isGenerating || isComplete) && (
            <div className="mt-5">
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-med-mint"
                  initial={{ width: "0%" }}
                  animate={{ width: isComplete ? "100%" : `${Math.max(18, (stageIndex + 1) * 25)}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </div>
              <div className="mt-4 grid gap-2">
                {reviewStages.map((stage, index) => (
                  <motion.div
                    key={stage}
                    initial={{ opacity: 0.35, x: -6 }}
                    animate={{
                      opacity: index <= stageIndex || isComplete ? 1 : 0.35,
                      x: index <= stageIndex || isComplete ? 0 : -6
                    }}
                    transition={{ duration: 0.2 }}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
                  >
                    <span className="text-sm font-bold text-white/75">{stage}</span>
                    <span className="text-xs font-black uppercase tracking-normal text-med-mint">
                      {index < stageIndex || isComplete ? "Done" : index === stageIndex ? "Active" : "Queued"}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {(isGenerating || isComplete) && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[0.82fr_1.18fr]">
          <ReviewTimeline activeIndex={activeTimelineIndex} complete={isComplete} />
          {isComplete ? <GovernanceReport review={review} /> : <ProcessingPanel />}
        </div>
      )}

      {isComplete && (
        <ActionPlanner
          actionPlan={actionPlan}
          isPlanning={isPlanning}
          isPlanComplete={isPlanComplete}
          planStageIndex={planStageIndex}
          onGenerate={() => {
            setIsPlanning(true);
            setIsPlanComplete(false);
          }}
        />
      )}
    </section>
  );
}

function ProcessingPanel() {
  return (
    <div className="rounded-lg border border-white/10 bg-night/45 p-5">
      <p className="eyebrow">Governance Review Report</p>
      <p className="mt-4 text-3xl font-black text-white">Reasoning in progress</p>
      <p className="mt-3 text-sm leading-6 text-white/62">
        The report will appear after MedX completes the deterministic metadata review sequence.
      </p>
    </div>
  );
}

function ReviewTimeline({ activeIndex, complete }: { activeIndex: number; complete: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-night/45 p-5">
      <p className="eyebrow">Review Timeline</p>
      <div className="mt-5 grid gap-3">
        {reviewTimeline.map(([label, status], index) => {
          const reached = complete || index <= activeIndex;
          const tone = status === "pass" ? "mint" : "amber";

          return (
            <motion.div
              key={label}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: reached ? 1 : 0.35 }}
              transition={{ duration: 0.2 }}
              className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.04] p-3"
            >
              <span className="text-sm font-black text-white">{label}</span>
              <Badge tone={reached ? tone : "neutral"}>{status === "pass" ? "Pass" : "Review"}</Badge>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function GovernanceReport({ review }: { review: GovernanceReportModel }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="rounded-lg border border-med-mint/25 bg-night/55 p-5 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Governance Review Report</p>
          <h3 className="mt-3 text-4xl font-black text-white">{review.overallStatus}</h3>
        </div>
        <Badge tone="mint">Confidence {review.confidence}</Badge>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <ReportSection title="Evidence Review" status={review.evidence.status} tone={review.evidence.tone}>
          <ReportLine label="Evidence" value={review.evidence.value} />
          <ReportLine label="Research reports" value="Present" />
          <ReportLine label="Benchmark artifacts" value="Detected" />
        </ReportSection>

        <ReportSection title="Explainability Review" status={review.explainability.status} tone={review.explainability.tone}>
          <ReportLine label="Explainability" value={review.explainability.value} />
          <ReportLine label="Documentation" value="Present" />
          <ReportLine label="Review artifacts" value="Available" />
        </ReportSection>

        <ReportSection title="Privacy Review" status={review.privacy.status} tone={review.privacy.tone}>
          <ReportLine label="Patient data" value="Remains local" />
          <ReportLine label="Privacy budget" value="Tracked" />
          <ReportLine label="Raw data movement" value="None indicated" />
        </ReportSection>

        <ReportSection title="Compliance Review" status="Requires Review" tone="amber">
          <ReportLine label="HIPAA certification" value="Not established" />
          <ReportLine label="GDPR certification" value="Not established" />
          <ReportLine label="Clinical deployment approval" value="Not established" />
        </ReportSection>
      </div>

      <div className="mt-5 rounded-lg border border-med-amber/25 bg-med-amber/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-black text-white">Deployment Readiness</p>
          <Badge tone="amber">Not Ready For Deployment</Badge>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-sm font-black text-white">Current evidence supports</p>
            <ul className="mt-3 grid gap-2 text-sm leading-6 text-white/68">
              <li>Research evaluation</li>
              <li>Technical review</li>
              <li>Institution collaboration</li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-black text-white">Current evidence does not support</p>
            <ul className="mt-3 grid gap-2 text-sm leading-6 text-white/68">
              <li>Clinical deployment</li>
              <li>Diagnostic use</li>
              <li>Regulatory certification</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <p className="text-lg font-black text-white">Final Recommendation</p>
        <p className="mt-3 text-sm leading-6 text-white/68">
          This model demonstrates sufficient evidence for research collaboration and technical review workflows.
          Additional clinical validation, compliance review, and deployment governance are required before production use.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge tone="mint">Research Ready</Badge>
          <Badge tone="amber">Deployment Not Approved</Badge>
        </div>
      </div>
    </motion.div>
  );
}

function ActionPlanner({
  actionPlan,
  isPlanning,
  isPlanComplete,
  planStageIndex,
  onGenerate
}: {
  actionPlan: ActionPlanModel;
  isPlanning: boolean;
  isPlanComplete: boolean;
  planStageIndex: number;
  onGenerate: () => void;
}) {
  const activeTimelineIndex = isPlanComplete
    ? actionTimeline.length - 1
    : Math.min(Math.max(planStageIndex, 0), actionTimeline.length - 1);

  return (
    <div className="mt-6 rounded-lg border border-white/10 bg-night/45 p-5 md:p-6">
      <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div>
          <Badge tone="blue">Autonomous Action Planner</Badge>
          <div className="mt-3">
            <FlowStrip steps={["Review", "Planner", "Action Plan"]} tone="blue" />
          </div>
          <h3 className="mt-4 text-3xl font-black text-white">Convert governance findings into next actions.</h3>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/66">
            The planner uses the completed governance review and current model metadata to create a deterministic
            remediation roadmap. It does not call external services or generate clinical recommendations.
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <button
            type="button"
            onClick={onGenerate}
            disabled={isPlanning}
            className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-lg border border-med-blue/35 bg-med-blue/10 px-5 text-sm font-black text-med-blue transition hover:border-med-blue/70 hover:bg-med-blue/15 disabled:cursor-wait disabled:opacity-70 sm:w-auto"
          >
            <RoadmapIcon />
            {isPlanning ? "Generating Action Plan" : "Generate Action Plan"}
          </button>

          {(isPlanning || isPlanComplete) && (
            <div className="mt-5">
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-med-blue"
                  initial={{ width: "0%" }}
                  animate={{ width: isPlanComplete ? "100%" : `${Math.max(18, (planStageIndex + 1) * 25)}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              </div>
              <div className="mt-4 grid gap-2">
                {actionStages.map((stage, index) => (
                  <motion.div
                    key={stage}
                    initial={{ opacity: 0.35, x: -6 }}
                    animate={{
                      opacity: index <= planStageIndex || isPlanComplete ? 1 : 0.35,
                      x: index <= planStageIndex || isPlanComplete ? 0 : -6
                    }}
                    transition={{ duration: 0.2 }}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
                  >
                    <span className="text-sm font-bold text-white/75">{stage}</span>
                    <span className="text-xs font-black uppercase tracking-normal text-med-blue">
                      {index < planStageIndex || isPlanComplete ? "Done" : index === planStageIndex ? "Active" : "Queued"}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {(isPlanning || isPlanComplete) && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <AgentTimeline activeIndex={activeTimelineIndex} complete={isPlanComplete} />
          {isPlanComplete ? <ActionPlanReport actionPlan={actionPlan} /> : <ActionPlanProcessingPanel />}
        </div>
      )}
    </div>
  );
}

function ActionPlanProcessingPanel() {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
      <p className="eyebrow">Autonomous Action Plan</p>
      <p className="mt-4 text-3xl font-black text-white">Planning in progress</p>
      <p className="mt-3 text-sm leading-6 text-white/62">
        MedX is converting governance findings into prioritized actions and a readiness roadmap.
      </p>
    </div>
  );
}

function AgentTimeline({ activeIndex, complete }: { activeIndex: number; complete: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
      <p className="eyebrow">Agent Timeline</p>
      <div className="mt-5 grid gap-3">
        {actionTimeline.map((label, index) => {
          const reached = complete || index <= activeIndex;

          return (
            <motion.div
              key={label}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: reached ? 1 : 0.35 }}
              transition={{ duration: 0.2 }}
              className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-night/35 p-3"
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

function ActionPlanReport({ actionPlan }: { actionPlan: ActionPlanModel }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="rounded-lg border border-med-blue/25 bg-white/[0.04] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Autonomous Action Plan</p>
          <h3 className="mt-3 text-4xl font-black text-white">Generated from current evidence and governance findings.</h3>
        </div>
        <div className="rounded-lg border border-white/10 bg-night/45 p-4">
          <p className="text-xs font-black uppercase tracking-normal text-white/45">Risk Level</p>
          <p className={`mt-2 text-3xl font-black ${actionPlan.risk.textClass}`}>{actionPlan.risk.level}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {actionPlan.priorities.map((priority) => (
          <PriorityCard key={priority.title} priority={priority} />
        ))}
      </div>

      <div className="mt-6 rounded-lg border border-white/10 bg-night/45 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Readiness Progress</p>
            <p className="mt-2 text-2xl font-black text-white">Research Ready to Deployment Review</p>
          </div>
          <Badge tone={actionPlan.risk.tone}>{actionPlan.risk.level} Risk</Badge>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-4">
          {["Current: Research Ready", "Next: External Validation", "Future: Clinical Evaluation", "Final: Deployment Review"].map(
            (step, index) => (
              <div key={step} className="relative rounded-lg border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-med-blue/15 text-sm font-black text-med-blue">
                  {index + 1}
                </span>
                <p className="mt-4 text-sm font-black leading-6 text-white">{step}</p>
              </div>
            )
          )}
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-med-mint/20 bg-med-mint/10 p-5">
        <p className="text-lg font-black text-white">Agent Notes</p>
        <p className="mt-3 text-sm leading-6 text-white/70">
          Current evidence supports technical review and collaboration workflows. Current evidence does not support
          diagnostic deployment or regulatory claims. Additional validation steps are recommended before advancing
          readiness.
        </p>
      </div>
    </motion.div>
  );
}

function PriorityCard({ priority }: { priority: ActionPriority }) {
  return (
    <div className="rounded-lg border border-white/10 bg-night/45 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-black uppercase tracking-normal text-white/45">Priority {priority.rank}</p>
          <p className="mt-2 text-2xl font-black text-white">{priority.title}</p>
        </div>
        <Badge tone={priority.tone}>{priority.status}</Badge>
      </div>
      <div className="mt-5 grid gap-3">
        <PlanningRow label="Reason" value={priority.reason} />
        <PlanningRow label="Recommended Action" value={priority.action} />
        <PlanningRow label="Expected Outcome" value={priority.outcome} />
      </div>
    </div>
  );
}

function PlanningRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
      <p className="text-xs font-black uppercase tracking-normal text-white/40">{label}</p>
      <p className="mt-2 text-sm font-bold leading-6 text-white/78">{value}</p>
    </div>
  );
}

function ReportSection({
  title,
  status,
  tone,
  children
}: {
  title: string;
  status: string;
  tone: "mint" | "amber";
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-black text-white">{title}</p>
        <Badge tone={tone}>{status}</Badge>
      </div>
      <div className="mt-4 grid gap-2">{children}</div>
    </div>
  );
}

function ReportLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-2 last:border-b-0 last:pb-0">
      <span className="text-sm text-white/52">{label}</span>
      <span className="text-right text-sm font-black text-white">{value}</span>
    </div>
  );
}

function ShieldBrainIcon() {
  return (
    <span className="relative grid h-6 w-6 place-items-center" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current" strokeWidth="2">
        <path d="M12 3l7 3v5c0 4.4-2.8 8.3-7 10-4.2-1.7-7-5.6-7-10V6l7-3z" />
        <path d="M9.2 12.4c-1.4-.9-1.2-3 .4-3.5.5-1.5 2.7-1.7 3.4-.3.8-.8 2.3-.3 2.5.9 1.3.4 1.5 2.2.3 3-.1 1.4-1.7 2.2-2.8 1.4-.8 1-2.6.7-3-.6-.4-.1-.6-.4-.8-.9z" />
      </svg>
    </span>
  );
}

function RoadmapIcon() {
  return (
    <span className="grid h-5 w-5 place-items-center" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2">
        <path d="M5 5h4v4H5zM15 5h4v4h-4zM15 15h4v4h-4zM7 9v2a2 2 0 0 0 2 2h6a2 2 0 0 1 2 2" />
      </svg>
    </span>
  );
}

type GovernanceReportModel = ReturnType<typeof buildGovernanceReview>;
type ActionPlanModel = ReturnType<typeof buildActionPlan>;
type ActionPriority = ActionPlanModel["priorities"][number];

function buildGovernanceReview(model: RegistryModel) {
  const evidencePass = model.evidence === "Available";
  const explainabilityPass = model.explainability === "Available";
  const privacyPass = model.privacyStrength.toLowerCase().includes("high");
  const researchReady = evidencePass && explainabilityPass && privacyPass;
  const confidence = model.qualityScore.endsWith("%") ? model.qualityScore : researchReady ? "84%" : "62%";

  return {
    overallStatus: researchReady ? "Research Ready" : "Research Review Required",
    confidence,
    evidence: {
      value: evidencePass ? "Evidence Available" : "Evidence Pending",
      status: evidencePass ? "Pass" : "Requires Review",
      tone: evidencePass ? ("mint" as const) : ("amber" as const)
    },
    explainability: {
      value: explainabilityPass ? "Explainability Available" : "Explainability Pending",
      status: explainabilityPass ? "Pass" : "Requires Review",
      tone: explainabilityPass ? ("mint" as const) : ("amber" as const)
    },
    privacy: {
      status: privacyPass ? "Pass" : "Requires Review",
      tone: privacyPass ? ("mint" as const) : ("amber" as const)
    }
  };
}

function buildActionPlan(model: RegistryModel, review: GovernanceReportModel) {
  return {
    risk: computeRiskLevel(model, review),
    priorities: [
      {
        rank: 1,
        title: "External Validation",
        status: "Critical",
        tone: "rose" as const,
        reason: "Clinical readiness not established.",
        action: "Perform independent validation across multiple institutions.",
        outcome: "Increase confidence in generalization."
      },
      {
        rank: 2,
        title: "Calibration Analysis",
        status: "High",
        tone: "amber" as const,
        reason: "Prediction thresholds require verification.",
        action: "Run calibration study and threshold analysis.",
        outcome: "Improve reliability and interpretability."
      },
      {
        rank: 3,
        title: "Privacy Audit",
        status: "High",
        tone: "amber" as const,
        reason: "Privacy evidence exists but formal audit process is incomplete.",
        action: "Document privacy workflow and audit trail.",
        outcome: "Increase governance transparency."
      },
      {
        rank: 4,
        title: "Clinical Review",
        status: "Medium",
        tone: "blue" as const,
        reason: "Diagnostic readiness has not been demonstrated.",
        action: "Collaborate with clinicians for evaluation.",
        outcome: "Support future validation."
      }
    ]
  };
}

function computeRiskLevel(model: RegistryModel, review: GovernanceReportModel) {
  let riskScore = 0;
  const confidenceValue = Number.parseInt(review.confidence, 10);

  if (model.status === "Experimental") riskScore += 1;
  if (model.status === "Research Only") riskScore += 2;
  if (model.evidence !== "Available") riskScore += 1;
  if (model.explainability !== "Available") riskScore += 1;
  if (!Number.isNaN(confidenceValue) && confidenceValue < 70) riskScore += 1;
  riskScore += 1;

  if (riskScore >= 4) {
    return { level: "High", tone: "rose" as const, textClass: "text-med-rose" };
  }

  if (riskScore >= 2) {
    return { level: "Medium", tone: "amber" as const, textClass: "text-med-amber" };
  }

  return { level: "Low", tone: "mint" as const, textClass: "text-med-mint" };
}
