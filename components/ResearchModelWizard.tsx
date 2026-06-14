"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/Badge";
import {
  MEDX_API_BASE,
  buildResearchModelPayload,
  type ApiHealthcareModel,
  type DataStatus,
  type ResearchModelChoices,
} from "@/lib/platform-api";

const wizardSteps = [
  {
    key: "modality",
    title: "Choose Clinical Modality",
    options: ["ECG", "Chest X-Ray"],
    description: "Radiology-based collaborative model.",
  },
  {
    key: "collaboration",
    title: "Collaboration Strategy",
    options: ["Single Institution", "Multi Institution"],
    description: "Multiple hospitals contribute local knowledge without sharing patient data.",
  },
  {
    key: "privacy",
    title: "Privacy Strategy",
    options: ["Standard Federated Learning", "Differential Privacy"],
    description: "Collaborative learning without raw data movement.",
  },
  {
    key: "workspace",
    title: "Workspace",
    options: ["apollo", "aiims-research", "fortis-network"],
    description: "Choose where the research model profile should be registered.",
  },
] as const;

const explainabilityLayers = ["Grad-CAM", "SHAP"];

const initializationStages = [
  "Initializing workspace...",
  "Preparing privacy layer...",
  "Registering explainability modules...",
  "Creating evidence container...",
  "Generating model profile...",
];

const defaultChoices: ResearchModelChoices = {
  modality: "Chest X-Ray",
  collaboration: "Multi Institution",
  privacy: "Standard Federated Learning",
  explainability: ["Grad-CAM", "SHAP"],
  workspace: "apollo",
};

export function ResearchModelWizard({ onModelCreated }: { onModelCreated?: (model: ApiHealthcareModel) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [stageIndex, setStageIndex] = useState(-1);
  const [choices, setChoices] = useState<ResearchModelChoices>(defaultChoices);
  const [persistenceStatus, setPersistenceStatus] = useState<DataStatus>("Local fallback");
  const [createdModelSlug, setCreatedModelSlug] = useState("pneumonia-detection-v1-5");

  const persistGeneratedModel = useCallback(async (payload: ReturnType<typeof buildResearchModelPayload>) => {
    setCreatedModelSlug(payload.slug);

    try {
      const response = await fetch(`${MEDX_API_BASE}/api/models`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const model = (await response.json()) as ApiHealthcareModel;
      onModelCreated?.(model);
      setPersistenceStatus("Live backend");
    } catch {
      setPersistenceStatus("Local fallback");
    }
  }, [onModelCreated]);

  useEffect(() => {
    if (!isInitializing) return;

    setIsComplete(false);
    setStageIndex(0);

    const timers = initializationStages.map((_, index) =>
      window.setTimeout(() => {
        setStageIndex(index);
      }, index * 500)
    );

    const payload = buildResearchModelPayload(choices);
    const completionTimer = window.setTimeout(() => {
      setStageIndex(initializationStages.length - 1);
      void persistGeneratedModel(payload).finally(() => {
        setIsInitializing(false);
        setIsComplete(true);
      });
    }, 2500);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(completionTimer);
    };
  }, [isInitializing, choices, persistGeneratedModel]);

  function resetWizard() {
    setStepIndex(0);
    setIsInitializing(false);
    setIsComplete(false);
    setStageIndex(-1);
    setChoices(defaultChoices);
    setPersistenceStatus("Local fallback");
    setCreatedModelSlug("pneumonia-detection-v1-5");
  }

  function updateChoice(key: (typeof wizardSteps)[number]["key"], selected: string) {
    setChoices((current) => ({ ...current, [key]: selected }));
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
            Build a research model profile, then open it for governance review, action planning, workspace monitoring,
            and human review. No training or clinical prediction is performed; backend persistence is used when
            available.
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
                  {["Clinical Modality", "Collaboration", "Privacy", "Workspace", "Explainability"].map((label, index) => (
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
                    options={[...currentStep.options]}
                    selected={choices[currentStep.key]}
                    onSelect={(selected) => updateChoice(currentStep.key, selected)}
                    description={currentStep.description}
                  />
                ) : (
                  <ExplainabilityStep
                    selected={choices.explainability}
                    onToggle={(layer) =>
                      setChoices((current) => ({
                        ...current,
                        explainability: current.explainability.includes(layer)
                          ? current.explainability.filter((item) => item !== layer)
                          : [...current.explainability, layer],
                      }))
                    }
                  />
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
              <h3 className="mt-3 text-3xl font-black text-white">Creating {buildResearchModelPayload(choices).name} {buildResearchModelPayload(choices).version}</h3>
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
                      x: index <= stageIndex ? 0 : -6,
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

          {isComplete && (
            <ModelSuccessScreen choices={choices} modelSlug={createdModelSlug} persistenceStatus={persistenceStatus} />
          )}
        </motion.div>
      )}
    </section>
  );
}

function WizardChoiceStep({
  title,
  options,
  selected,
  onSelect,
  description,
}: {
  title: string;
  options: string[];
  selected: string;
  onSelect: (selected: string) => void;
  description: string;
}) {
  return (
    <div>
      <p className="eyebrow">{title}</p>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {options.map((option) => (
          <button
            type="button"
            onClick={() => onSelect(option)}
            key={option}
            className={`rounded-lg border p-4 text-left transition ${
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
              <p className="font-black text-white">{labelForOption(option)}</p>
            </div>
          </button>
        ))}
      </div>
      <p className="mt-5 text-sm leading-6 text-white/68">{description}</p>
    </div>
  );
}

function ExplainabilityStep({ selected, onToggle }: { selected: string[]; onToggle: (layer: string) => void }) {
  return (
    <div>
      <p className="eyebrow">Explainability Layer</p>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {explainabilityLayers.map((layer) => (
          <button
            type="button"
            onClick={() => onToggle(layer)}
            key={layer}
            className={`rounded-lg border p-4 text-left transition ${
              selected.includes(layer) ? "border-med-mint/35 bg-med-mint/10" : "border-white/10 bg-white/[0.035]"
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`grid h-5 w-5 place-items-center rounded-md text-xs font-black ${
                  selected.includes(layer) ? "bg-med-mint text-night" : "border border-white/25 text-white/40"
                }`}
              >
                {selected.includes(layer) ? "✓" : ""}
              </span>
              <p className="font-black text-white">{layer}</p>
            </div>
          </button>
        ))}
      </div>
      <p className="mt-5 text-sm leading-6 text-white/68">Model explanations available for technical review.</p>
    </div>
  );
}

function ModelSuccessScreen({
  choices,
  modelSlug,
  persistenceStatus,
}: {
  choices: ResearchModelChoices;
  modelSlug: string;
  persistenceStatus: DataStatus;
}) {
  const payload = buildResearchModelPayload(choices);
  const generatedModel = [
    ["Status", "Experimental"],
    ["Modality", choices.modality],
    ["Collaboration", choices.collaboration],
    ["Privacy", payload.privacy_status],
    ["Explainability", payload.explainability_status],
    ["Health", "Healthy"],
    ["Evidence", "Pending"],
    ["Research Maturity", "Early Stage"],
    ["Confidence", `${payload.confidence}%`],
    ["Workspace", labelForOption(choices.workspace)],
    ["Human Review", "Recommended"],
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="mint">Model Successfully Initialized</Badge>
            <Badge tone={persistenceStatus === "Live backend" ? "blue" : "amber"}>{persistenceStatus}</Badge>
          </div>
          <h3 className="mt-4 text-4xl font-black text-white">
            {payload.name} {payload.version}
          </h3>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
            MedX created a collaborative research model profile. When the backend is available, this profile is
            persisted in PostgreSQL and logged in the audit trail. Otherwise the deterministic local demo remains ready.
          </p>
        </div>
        <Link
          href={`/models/${modelSlug}`}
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
              "Human Review",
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

function labelForOption(value: string) {
  const labels: Record<string, string> = {
    apollo: "Apollo Collaborative Network",
    "aiims-research": "AIIMS Research Workspace",
    "fortis-network": "Fortis Network",
  };

  return labels[value] ?? value;
}
