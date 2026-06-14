import Link from "next/link";
import { Badge } from "@/components/Badge";
import { HospitalNetworkMap } from "@/components/HospitalNetworkMap";
import { LiveMissionControlPanel } from "@/components/LiveMissionControlPanel";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { QuickDemoPanel } from "@/components/QuickDemoPanel";
import { loadFedMedEvidence } from "@/lib/fedmed-artifacts";
import {
  buildMissionControlSummary,
  hospitalAdminFlow,
  missionControlEvidenceFeed,
  models,
  researcherFlow
} from "@/lib/product-platform";

const operationsModels = models.slice(0, 3);

export default function MissionControlPage() {
  const summary = buildMissionControlSummary();
  const evidence = loadFedMedEvidence();
  const networkOverview = [
    ["Active institutions", String(summary.activeInstitutions)],
    ["Collaborative workspaces", String(summary.collaborativeWorkspaces)],
    ["Shared models", String(summary.sharedModels)],
    ["Evidence reports", String(summary.evidenceReports)],
    ["Models under monitoring", String(summary.modelsUnderMonitoring)],
    ["Privacy status", summary.privacyStatus]
  ];
  const importStatus = [
    ["Source", evidence.importStatus.source],
    ["Last import", evidence.importStatus.lastImport ?? "Unavailable"],
    ["Files available", `${evidence.importStatus.filesAvailable}/${evidence.importStatus.filesExpected}`],
    ["Import status", evidence.importStatus.importStatus],
    ["Stale data warning", evidence.importStatus.staleDataWarning],
    ["Missing artifact warning", evidence.importStatus.missingArtifactWarning]
  ];
  const privacyTrust = [
    ["Raw data movement", "None"],
    ["Privacy strength", "High"],
    ["Evidence reports", "Available"],
    ["Compliance", "Gap-tracked, not certified"],
    ["Human review", "Required"]
  ];
  const monitoring = [
    ["Stable models", String(summary.stableModels)],
    ["Models needing review", String(summary.modelsNeedingReview)],
    ["Institution drift signals", String(summary.driftSignalsDetected)],
    ["Recent warnings", "Review recommended"]
  ];
  const systemHealth = [
    ["System Health", "Demo ready"],
    ["Evidence Activity", evidence.executiveSummary.benchmarkCompletion],
    ["Recent Reviews", "PostgreSQL history available"],
    ["Action Plans Generated", "Deterministic"],
    ["Artifacts Processed", "Upload or sample artifact"],
    ["Workspace Status", "Apollo demo active"]
  ];

  return (
    <ProductPageShell>
      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div>
          <p className="eyebrow">Mission Control</p>
          <h1 className="mt-3 max-w-5xl text-6xl font-black leading-tight tracking-normal text-white">
            MedX Mission Control
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
            A unified operating view for collaborative healthcare AI. MedX helps institutions collaborate without
            sharing patient data while tracking privacy, evidence, model health, and research readiness.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Badge tone="mint">Research foundation active</Badge>
            <Badge tone="blue">Evidence available</Badge>
            <Badge tone="amber">Privacy tracked</Badge>
            <Badge tone="rose">Human review required</Badge>
            <Badge tone="neutral">Simulated product data</Badge>
          </div>
        </div>
        <QuickDemoPanel />
      </section>

      <section className="mt-10 overflow-hidden rounded-lg border border-med-mint/20 bg-med-mint/10">
        <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-6">
          {systemHealth.map(([label, value]) => (
            <div key={label} className="p-5">
              <p className="text-sm text-white/55">{label}</p>
              <p className="mt-3 text-2xl font-black text-white">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <LiveMissionControlPanel />

      <section className="mt-14 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <MotionCard>
          <Badge tone="mint">Hospital administrator journey</Badge>
          <h2 className="mt-4 text-4xl font-black text-white">A clear path from collaboration to review.</h2>
          <div className="mt-6 grid gap-3">
            {hospitalAdminFlow.map((step, index) => (
              <div key={step} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                  {index + 1}
                </span>
                <p className="font-black text-white">{step}</p>
              </div>
            ))}
          </div>
        </MotionCard>
        <MotionCard>
          <Badge tone="blue">Researcher journey</Badge>
          <h2 className="mt-4 text-4xl font-black text-white">Research depth remains one layer down.</h2>
          <div className="mt-6 grid gap-3">
            {researcherFlow.map((step, index) => (
              <div key={step} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-med-blue/35 bg-med-blue/10 text-sm font-black text-med-blue">
                  {index + 1}
                </span>
                <p className="font-black text-white">{step}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-12 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-6">
        {networkOverview.map(([label, value]) => (
          <div key={label} className="p-5 xl:min-h-36">
            <p className="text-sm text-white/55">{label}</p>
            <p className="mt-3 text-3xl font-black text-white">{value}</p>
          </div>
        ))}
        </div>
      </section>

      <section className="mt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Hospital Network</p>
            <h2 className="mt-3 text-4xl font-black text-white">Institutions collaborate. Patient data stays local.</h2>
          </div>
          <Link href="/collaborations/network" className="text-sm font-black text-med-mint">
            Open network view
          </Link>
        </div>
        <HospitalNetworkMap />
      </section>

      <section className="mt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Model Operations</p>
            <h2 className="mt-3 text-4xl font-black text-white">Models, evidence, explanations, and monitoring in one place.</h2>
          </div>
          <Link href="/models" className="text-sm font-black text-med-mint">
            View registry
          </Link>
        </div>
        <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
          {operationsModels.map((model) => (
            <div
              key={model.slug}
              className="grid gap-4 border-b border-white/10 p-5 last:border-b-0 lg:grid-cols-[0.8fr_1.2fr] lg:items-center"
            >
              <div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="blue">{model.monitoringDemo.healthStatus}</Badge>
                  <Badge tone="mint">{model.privacyStrength}</Badge>
                </div>
                <h3 className="mt-4 text-2xl font-black text-white">{model.name}</h3>
              </div>
              <div className="grid gap-3 text-sm text-white/70 sm:grid-cols-2 xl:grid-cols-5">
                <StatusCell label="Health" value={model.monitoringDemo.overallHealth} />
                <StatusCell label="Evidence" value={model.evidence} />
                <StatusCell label="Privacy" value={model.privacyStrength} />
                <StatusCell label="Explainability" value={model.explainability} />
                <StatusCell label="Monitoring" value={model.monitoringDemo.status} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-2">
        <MotionCard>
          <p className="eyebrow">Privacy + Trust</p>
          <h2 className="mt-3 text-3xl font-black text-white">Trust controls stay visible.</h2>
          <div className="mt-6 grid gap-3">
            {privacyTrust.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm text-white/55">{label}</p>
                <p className="text-right text-sm font-black text-white">{value}</p>
              </div>
            ))}
          </div>
        </MotionCard>

        <MotionCard>
          <p className="eyebrow">Drift + Monitoring</p>
          <h2 className="mt-3 text-3xl font-black text-white">Model health becomes an operating signal.</h2>
          <div className="mt-6 grid gap-3">
            {monitoring.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm text-white/55">{label}</p>
                <p className="text-right text-sm font-black text-white">{value}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <MotionCard>
          <p className="eyebrow">Evidence Feed</p>
          <div className="mt-6 grid gap-4">
            {missionControlEvidenceFeed.map((event, index) => (
              <div key={event} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                  {index + 1}
                </span>
                <p className="font-bold text-white">{event}</p>
              </div>
            ))}
          </div>
        </MotionCard>

        <MotionCard className="border-med-blue/25">
          <p className="eyebrow">Research Foundation</p>
          <h2 className="mt-3 text-4xl font-black text-white">Powered by FedMed</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              ["Benchmark runs", "12"],
              ["Seeds", "3"],
              ["Failures", "0"],
              ["Dataset", "ChestMNIST"],
              ["Calibration", "Limitations documented"],
              ["Evidence", "Research Hub available"]
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm text-white/55">{label}</p>
                <p className="mt-2 text-xl font-black text-white">{value}</p>
              </div>
            ))}
          </div>
          <Link
            href="/evidence/analyze"
            className="mt-6 inline-flex min-h-11 items-center rounded-full border border-med-blue/35 bg-med-blue/10 px-5 text-sm font-black text-med-blue transition hover:border-med-blue/70 hover:bg-med-blue/15"
          >
            Analyze Evidence Artifact
          </Link>
          <Link href="/research" className="mt-4 inline-flex text-sm font-black text-med-mint">
            Open Research Hub
          </Link>
        </MotionCard>
      </section>

      <section className="mt-14">
        <MotionCard className="border-med-amber/25">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge tone="amber">Artifact import status</Badge>
              <h2 className="mt-4 text-3xl font-black text-white">FedMed evidence import is local and reviewable.</h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
                This is an operational status card for imported research artifacts. It does not run FedMed and does
                not estimate missing evidence.
              </p>
            </div>
          <Link href="/dashboard/artifacts" className="text-sm font-black text-med-mint">
            Open Artifact Explorer
          </Link>
          <Link href="/evidence/history" className="text-sm font-black text-med-blue">
            View Evidence History
          </Link>
          <Link href="/audit" className="text-sm font-black text-med-mint">
            Open Audit Trail
          </Link>
          </div>
          <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
            {importStatus.map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-4 border-b border-white/10 p-4 last:border-b-0"
              >
                <p className="text-sm text-white/55">{label}</p>
                <p className="text-right text-sm font-black leading-6 text-white">{value}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-14 rounded-[2rem] border border-med-amber/25 bg-med-amber/10 p-6 md:p-8">
        <Badge tone="amber">Claim boundary</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">What Mission Control does not claim</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            "Research prototype",
            "Not diagnostic software",
            "Not clinical deployment",
            "Not HIPAA/GDPR certified",
            "Not regulatory monitoring"
          ].map((boundary) => (
            <div key={boundary} className="rounded-2xl border border-white/10 bg-night/35 p-4">
              <p className="font-black text-white">{boundary}</p>
            </div>
          ))}
        </div>
      </section>
    </ProductPageShell>
  );
}

function StatusCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
      <p className="text-xs font-bold uppercase tracking-normal text-white/40">{label}</p>
      <p className="mt-2 font-black leading-5 text-white">{value}</p>
    </div>
  );
}
