import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";

const organizationControls = [
  "Organization profile",
  "Members and roles",
  "Workspace access",
  "Institution invitations"
];

const evidenceSources = [
  ["FedMed benchmark reports", "Enabled", true],
  ["Metric analysis", "Enabled", true],
  ["Calibration analysis", "Available when predictions are persisted", false],
  ["External uploads", "Planned", false]
] as const;

const privacyPreferences = [
  ["Privacy strength default", "High", true],
  ["Raw data movement", "Blocked", true],
  ["Privacy budget tracking", "Enabled", true],
  ["Secure aggregation", "Planned", false]
] as const;

const reviewWorkflows = [
  "Research review required",
  "Human review required",
  "Compliance review required before deployment claim",
  "Clinical validation required before clinical use"
];

const governanceActions = [
  "Export evidence package",
  "Download artifact bundle",
  "Generate readiness report",
  "Archive workspace"
];

export default function PlatformSettingsPage() {
  return (
    <ProductPageShell>
      <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-end">
        <div>
          <p className="eyebrow">Settings</p>
          <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            Platform controls for evidence, privacy, and review workflows.
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
            A preview of how healthcare organizations would configure MedX before connecting real institutions or
            production systems.
          </p>
        </div>
        <MotionCard className="border-med-amber/25">
          <Badge tone="amber">Future controls</Badge>
          <h2 className="mt-4 text-3xl font-black text-white">No settings are persisted in this MVP.</h2>
          <p className="mt-4 text-sm leading-6 text-white/68">
            These controls communicate the intended operating model. They are not active production configuration,
            authentication, compliance certification, or clinical deployment controls.
          </p>
          <Link
            href="/audit"
            className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-med-mint/35 bg-med-mint/10 px-5 text-sm font-black text-med-mint"
          >
            Open Audit Trail
          </Link>
        </MotionCard>
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <MotionCard>
          <p className="eyebrow">Organization Controls</p>
          <div className="mt-6 grid gap-3">
            {organizationControls.map((control) => (
              <ControlRow key={control} label={control} status="Future control" active={false} />
            ))}
          </div>
        </MotionCard>

        <MotionCard>
          <p className="eyebrow">Evidence Sources</p>
          <div className="mt-6 grid gap-3">
            {evidenceSources.map(([label, status, active]) => (
              <ControlRow key={label} label={label} status={status} active={active} />
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <MotionCard>
          <p className="eyebrow">Privacy Preferences</p>
          <div className="mt-6 grid gap-3">
            {privacyPreferences.map(([label, status, active]) => (
              <ControlRow key={label} label={label} status={status} active={active} />
            ))}
          </div>
        </MotionCard>

        <MotionCard>
          <p className="eyebrow">Review Workflows</p>
          <div className="mt-6 grid gap-3">
            {reviewWorkflows.map((workflow) => (
              <ControlRow key={workflow} label={workflow} status="Required" active />
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-6">
        <MotionCard className="border-med-blue/25">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow">Export + Governance</p>
              <h2 className="mt-3 text-3xl font-black text-white">Evidence packaging will become a governance workflow.</h2>
            </div>
            <Badge tone="blue">Preview only</Badge>
          </div>
          <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
            {governanceActions.map((action) => (
              <div key={action} className="flex items-center justify-between gap-4 border-b border-white/10 p-4 last:border-b-0">
                <div className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/35" />
                  <p className="text-sm font-black leading-6 text-white">{action}</p>
                </div>
                <Badge tone="neutral">Future action</Badge>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>
    </ProductPageShell>
  );
}

function ControlRow({ label, status, active }: { label: string; status: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div>
        <p className="font-black text-white">{label}</p>
        <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-white/40">{status}</p>
      </div>
      <span
        className={`flex h-7 w-12 shrink-0 items-center rounded-full border p-1 ${
          active ? "justify-end border-med-mint/35 bg-med-mint/15" : "justify-start border-white/15 bg-white/5"
        }`}
        aria-label={`${label}: ${status}`}
      >
        <span className={`h-4 w-4 rounded-full ${active ? "bg-med-mint" : "bg-white/35"}`} />
      </span>
    </div>
  );
}
