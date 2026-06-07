import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";

const healthMetrics = [
  ["Active studies", "3"],
  ["Partner institutions", "7"],
  ["Evidence reports", "12"],
  ["Shared models", "4"],
  ["Collaboration health", "91%"]
];

const activeStudies = [
  {
    title: "Chest Imaging Study",
    partners: "3 institutions",
    modelLabel: "Model",
    model: "Pneumonia Detection v1.4",
    reports: "6",
    status: "Active",
    tone: "mint" as const
  },
  {
    title: "Explainability Review Group",
    partners: "Hospitals + researchers",
    modelLabel: "Model",
    model: "Chest X-Ray Foundation Model",
    reports: "4",
    status: "Review",
    tone: "blue" as const
  },
  {
    title: "Privacy Readiness Pilot",
    partners: "Admins + technical teams",
    modelLabel: "Focus",
    model: "Privacy, audit, readiness gaps",
    reports: "2",
    status: "Gap-tracking",
    tone: "amber" as const
  }
];

const contributions = [
  ["Apollo", "4 reports", "21 local updates", "Today"],
  ["Fortis", "5 reports", "19 local updates", "Yesterday"],
  ["AIIMS", "2 reports", "11 reviews", "2 days ago"],
  ["HealthAI Startup", "1 report", "Explainability review", "3 days ago"]
];

const activityFeed = [
  "Evidence Report #6 generated",
  "Fortis completed local update",
  "AIIMS added research review",
  "HealthAI added explainability note",
  "Privacy readiness gap updated"
];

export default function CollaborationsPage() {
  return (
    <ProductPageShell>
      <section className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-end">
        <div>
          <p className="eyebrow">Collaborations</p>
          <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            Healthcare AI is built together, not in isolation.
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
            Track shared studies, partner institutions, contribution activity, and evidence generation while patient
            data remains local.
          </p>
          <Link
            href="/collaborations/network"
            className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-med-mint px-5 text-sm font-black text-night transition hover:bg-med-mint/90"
          >
            Open Network View
          </Link>
        </div>

        <MotionCard className="border-med-mint/25">
          <Badge tone="mint">Operating surface</Badge>
          <h2 className="mt-4 text-3xl font-black text-white">Collaboration health is visible.</h2>
          <p className="mt-4 text-sm leading-6 text-white/68">
            MedX frames collaboration as active work: studies, evidence, partner contributions, and review activity.
            This is demonstration product data, not live hospital integration.
          </p>
        </MotionCard>
      </section>

      <section className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-5">
        {healthMetrics.map(([label, value]) => (
          <MotionCard key={label} className="xl:min-h-40">
            <p className="text-sm text-white/55">{label}</p>
            <p className="mt-3 text-4xl font-black text-white">{value}</p>
          </MotionCard>
        ))}
      </section>

      <section className="mt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Active Studies</p>
            <h2 className="mt-3 text-4xl font-black text-white">Shared work with evidence attached.</h2>
          </div>
          <Badge tone="neutral">Simulated collaboration data</Badge>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          {activeStudies.map((study) => (
            <MotionCard key={study.title} className="min-h-80">
              <div className="flex flex-wrap gap-2">
                <Badge tone={study.tone}>{study.status}</Badge>
                <Badge>{study.partners}</Badge>
              </div>
              <h3 className="mt-5 text-3xl font-black leading-tight text-white">{study.title}</h3>
              <div className="mt-6 grid gap-3 text-sm text-white/70">
                <InfoRow label={study.modelLabel} value={study.model} />
                <InfoRow label="Evidence reports" value={study.reports} />
                <InfoRow label="Patient data" value="Remains local" />
              </div>
            </MotionCard>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <MotionCard>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Institution Contributions</p>
              <h2 className="mt-3 text-3xl font-black text-white">Who is moving the collaboration forward.</h2>
            </div>
            <Badge tone="blue">Local updates only</Badge>
          </div>
          <div className="grid gap-3">
            {contributions.map(([institution, reports, contribution, activity]) => (
              <div
                key={institution}
                className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 md:grid-cols-[1fr_0.8fr_1fr_0.8fr] md:items-center"
              >
                <p className="text-lg font-black text-white">{institution}</p>
                <p className="text-sm font-bold text-med-mint">{reports}</p>
                <p className="text-sm text-white/68">{contribution}</p>
                <p className="text-sm font-bold text-white/55">{activity}</p>
              </div>
            ))}
          </div>
        </MotionCard>

        <MotionCard>
          <p className="eyebrow">Recent Activity</p>
          <h2 className="mt-3 text-3xl font-black text-white">The network is doing work.</h2>
          <div className="mt-6 grid gap-4">
            {activityFeed.map((event, index) => (
              <div key={event} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                  {index + 1}
                </span>
                <p className="font-bold text-white">{event}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>
    </ProductPageShell>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">{label}</p>
      <p className="mt-2 font-black leading-6 text-white">{value}</p>
    </div>
  );
}
