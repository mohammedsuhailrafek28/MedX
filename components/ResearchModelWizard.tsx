"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/Badge";

const wizardSteps = [
  {
    title: "Choose Clinical Modality",
    options: ["ECG", "Chest X-Ray"],
    selected: "Chest X-Ray",
    description: "Radiology-based collaborative model."
  },
  {
    title: "Collaboration Strategy",
    options: ["Single Institution", "Multi Institution"],
    selected: "Multi Institution",
    description: "Multiple hospitals contribute local knowledge without sharing patient data."
  },
  {
    title: "Privacy Strategy",
    options: ["Standard Federated Learning", "Differential Privacy"],
    selected: "Standard Federated Learning",
    description: "Collaborative learning without raw data movement."
  }
];

const explainabilityLayers = ["Grad-CAM", "SHAP"];

const initializationStages = [
  "Initializing workspace...",
  "Preparing privacy layer...",
  "Registering explainability modules...",
  "Creating evidence container...",
  "Generating model profile..."
];

export function ResearchModelWizard() {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [stageIndex, setStageIndex] = useState(-1);

  useEffect(() => {
    if (!isInitializing) return;

    setIsComplete(false);
    setStageIndex(0);

    const timers = initializationStages.map((_, index) =>
      window.setTimeout(() => {
        setStageIndex(index);
      }, index * 500)
    );

    const completionTimer = window.setTimeout(() => {
      setStageIndex(initializationStages.length - 1);
      setIsInitializing(false);
      setIsComplete(true);
    }, 2500);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(completionTimer);
    };
  }, [isInitializing]);

  function resetWizard() {
    setStepIndex(0);
    setIsInitializing(false);
    setIsComplete(false);
    setStageIndex(-1);
  }

  const currentStep = wizardSteps[stepIndex];
  const showExplainabilityStep = stepIndex === wizardSteps.length;
  const isFinalChoiceStep = showExplainabilityStep;

  return (
    <section className="mt-10 rounded-lg border border-med-mint/25 bg-med-mint/10 p-5 md:p-7">
      <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="mint">Create Research Model</Badge>
            <Badge tone="neutral">Deterministic demo workflow</Badge>
          </div>
          <h2 className="mt-4 text-3xl font-black text-white">Create a collaborative healthcare AI model profile.</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
            Build a local research model profile, then open it for governance review, action planning, workspace
            monitoring, and human review. No training, APIs, or persistence are used.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetWizard();
            setIsOpen(true);
          }}
          className="inline-flex min-h-12 items-center justify-center rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90"
        >
          + New Research Model
        </button>
      </div>

      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="mt-6 rounded-lg border border-white/10 bg-night/55 p-5"
        >
          {!isInitializing && !isComplete && (
            <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
              <div>
                <p className="eyebrow">Model Wizard</p>
                <div className="mt-5 grid gap-3">
                  {["Clinical Modality", "Collaboration", "Privacy", "Explainability"].map((label, index) => (
                    <div
                      key={label}
                      className={`rounded-lg border p-3 ${
                        index === stepIndex ? "border-med-mint/35 bg-med-mint/10" : "border-white/10 bg-white/[0.035]"
                      }`}
                    >
                      <p className="text-xs font-black uppercase tracking-normal text-white/40">Step {index + 1}</p>
                      <p className="mt-1 text-sm font-black text-white">{label}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                {!showExplainabilityStep ? (
                  <WizardChoiceStep
                    title={currentStep.title}
                    options={currentStep.options}
                    selected={currentStep.selected}
                    description={currentStep.description}
                  />
                ) : (
                  <ExplainabilityStep />
                )}

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
                    disabled={stepIndex === 0}
                    className="inline-flex min-h-11 items-center rounded-lg border border-white/15 px-5 text-sm font-black text-white/70 transition hover:border-white/30 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Back
                  </button>
                  {!isFinalChoiceStep ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((value) => value + 1)}
                      className="inline-flex min-h-11 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90"
                    >
                      Continue
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsInitializing(true)}
                      className="inline-flex min-h-11 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90"
                    >
                      Initialize Model
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-transparent px-5 text-sm font-black text-white/45 transition hover:bg-white/5 hover:text-white/70"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {isInitializing && (
            <div>
              <p className="eyebrow">Initializing model</p>
              <h3 className="mt-3 text-3xl font-black text-white">Creating Pneumonia Detection v1.5</h3>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-med-mint"
                  initial={{ width: "0%" }}
                  animate={{ width: `${Math.max(15, (stageIndex + 1) * 20)}%` }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                />
              </div>
              <div className="mt-5 grid gap-2">
                {initializationStages.map((stage, index) => (
                  <motion.div
                    key={stage}
                    initial={{ opacity: 0.35, x: -6 }}
                    animate={{
                      opacity: index <= stageIndex ? 1 : 0.35,
                      x: index <= stageIndex ? 0 : -6
                    }}
                    transition={{ duration: 0.2 }}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
                  >
                    <span className="text-sm font-bold text-white/75">{stage}</span>
                    <span className="text-xs font-black uppercase tracking-normal text-med-mint">
                      {index < stageIndex ? "Done" : index === stageIndex ? "Active" : "Queued"}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {isComplete && <ModelSuccessScreen />}
        </motion.div>
      )}
    </section>
  );
}

function WizardChoiceStep({
  title,
  options,
  selected,
  description
}: {
  title: string;
  options: string[];
  selected: string;
  description: string;
}) {
  return (
    <div>
      <p className="eyebrow">{title}</p>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {options.map((option) => (
          <div
            key={option}
            className={`rounded-lg border p-4 ${
              option === selected ? "border-med-mint/35 bg-med-mint/10" : "border-white/10 bg-white/[0.035]"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`grid h-5 w-5 place-items-center rounded-full border ${
                  option === selected ? "border-med-mint" : "border-white/25"
                }`}
              >
                {option === selected && <span className="h-2.5 w-2.5 rounded-full bg-med-mint" />}
              </span>
              <p className="font-black text-white">{option}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm leading-6 text-white/68">{description}</p>
    </div>
  );
}

function ExplainabilityStep() {
  return (
    <div>
      <p className="eyebrow">Explainability Layer</p>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {explainabilityLayers.map((layer) => (
          <div key={layer} className="rounded-lg border border-med-mint/35 bg-med-mint/10 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-5 w-5 place-items-center rounded-md bg-med-mint text-xs font-black text-night">✓</span>
              <p className="font-black text-white">{layer}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm leading-6 text-white/68">Model explanations available for technical review.</p>
    </div>
  );
}

function ModelSuccessScreen() {
  const generatedModel = [
    ["Status", "Experimental"],
    ["Modality", "Chest X-Ray"],
    ["Collaboration", "Multi Institution"],
    ["Privacy", "Standard FL"],
    ["Explainability", "Grad-CAM + SHAP"],
    ["Health", "Healthy"],
    ["Evidence", "Pending"],
    ["Research Maturity", "Early Stage"],
    ["Confidence", "72%"],
    ["Workspace", "Apollo Collaborative Network"],
    ["Human Review", "Recommended"]
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge tone="mint">Model Successfully Initialized</Badge>
          <h3 className="mt-4 text-4xl font-black text-white">Pneumonia Detection v1.5</h3>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
            MedX created a collaborative research model profile. This local deterministic model is ready for demo
            review workflows.
          </p>
        </div>
        <Link
          href="/models/pneumonia-detection-v1-5"
          className="inline-flex min-h-11 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90"
        >
          Open Model
        </Link>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_0.9fr]">
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-lg font-black text-white">This model is now eligible for</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              "Governance Review",
              "Autonomous Action Planning",
              "Workspace Monitoring",
              "Evidence Generation",
              "Human Review"
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-lg border border-white/10 bg-night/45 p-3">
                <span className="grid h-6 w-6 place-items-center rounded-md bg-med-mint text-xs font-black text-night">✓</span>
                <p className="text-sm font-black text-white">{item}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
          {generatedModel.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 border-b border-white/10 p-3 last:border-b-0">
              <span className="text-sm text-white/52">{label}</span>
              <span className="text-right text-sm font-black text-white">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

