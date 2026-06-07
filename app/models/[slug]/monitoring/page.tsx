import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback, type ApiModelHealthSurface } from "@/lib/api";
import { getModel, models, type DriftSeverity, type ModelHealthSignal } from "@/lib/product-platform";

export function generateStaticParams() {
  return models.map((model) => ({ slug: model.slug }));
}

export default async function ModelMonitoringPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = getModel(slug);

  if (!model) {
    notFound();
  }

  const fallbackHealth: ApiModelHealthSurface = {
    slug: model.slug,
    modelName: model.name,
    monitoringDemo: model.monitoringDemo,
    claimBoundaries: [
      "Not live clinical monitoring",
      "Not patient safety certification",
      "Not regulatory monitoring",
      "Not a replacement for human review"
    ]
  };
  const healthResult = await withApiFallback(() => medxApi.modelHealth(model.slug), fallbackHealth);
  const healthSurface = healthResult.data;
  const monitoring = healthSurface.monitoringDemo;

  return (
    <ProductPageShell>
      <Link href={`/models/${model.slug}`} className="text-sm font-bold text-med-mint">
        Back to model
      </Link>

      <section className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-end">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="blue">Model health</Badge>
            <Badge tone="amber">Demonstration monitoring only</Badge>
          </div>
          <h1 className="mt-5 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            Watch whether healthcare AI remains trustworthy.
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
            Healthcare data changes as hospitals, scanners, patient populations, and workflows change. MedX
            models that risk surface as health signals, evidence reports, and human review recommendations.
          </p>
          <div className="mt-5">
            <ApiStatusIndicator status={healthResult.status} error={healthResult.error?.message ?? null} />
          </div>
        </div>

        <MotionCard className="border-med-blue/25">
          <p className="eyebrow">Health Overview</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Signal label="Model" value={healthSurface.modelName} />
            <Signal label="Status" value={monitoring.status} />
            <Signal label="Overall health" value={monitoring.overallHealth} />
            <Signal label="Last checked" value={monitoring.lastChecked} />
          </div>
        </MotionCard>
      </section>

      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Drift Signals</p>
            <h2 className="mt-3 text-3xl font-black text-white">Signals that recommend review.</h2>
          </div>
          <Badge tone={toneForHealthSignal(monitoring.healthStatus)}>{monitoring.healthStatus}</Badge>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-5">
          {monitoring.driftSignals.map((signal) => (
            <MotionCard key={signal}>
              <Badge tone="blue">Tracked</Badge>
              <p className="mt-4 text-xl font-black leading-7 text-white">{signal}</p>
            </MotionCard>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Institution Drift Panel</p>
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {monitoring.institutionDrift.map((institution) => (
            <MotionCard key={institution.institution} className="min-h-64">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-white/55">{institution.institution}</p>
                  <p className="mt-3 text-5xl font-black text-white">{institution.driftPercentage}%</p>
                </div>
                <Badge tone={toneForSeverity(institution.severity)}>{institution.severity}</Badge>
              </div>
              <p className="mt-5 text-sm leading-6 text-white/68">
                {institution.institution} distribution shifted by {institution.driftPercentage}%.
              </p>
              <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">Recommended action</p>
                <p className="mt-2 text-sm font-bold leading-6 text-white/82">{institution.recommendation}</p>
              </div>
            </MotionCard>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <MotionCard>
          <p className="eyebrow">Model Health Timeline</p>
          <div className="mt-6 grid gap-4">
            {monitoring.timeline.map((event, index) => (
              <div key={event} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-blue text-sm font-black text-night">
                  {index + 1}
                </span>
                <p className="font-bold text-white">{event}</p>
              </div>
            ))}
          </div>
        </MotionCard>

        <div className="grid gap-5">
          <MotionCard>
            <p className="eyebrow">Risk Explanation</p>
            <p className="mt-4 text-2xl font-black leading-tight text-white">
              Drift does not mean the model is wrong.
            </p>
            <p className="mt-4 text-sm leading-6 text-white/68">
              It means the environment changed enough that review is needed. MedX treats model health as a reason
              to generate evidence, compare versions, and involve people before trust erodes quietly.
            </p>
          </MotionCard>

          <MotionCard>
            <p className="eyebrow">Suggested Actions</p>
            <div className="mt-5 grid gap-3">
              {monitoring.suggestedActions.map((action) => (
                <div key={action} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-sm font-bold text-white/82">{action}</p>
                </div>
              ))}
            </div>
          </MotionCard>
        </div>
      </section>

      <section className="mt-14 rounded-[2rem] border border-med-amber/25 bg-med-amber/10 p-6 md:p-8">
        <Badge tone="amber">Claim boundary</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">Demonstration monitoring only</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {healthSurface.claimBoundaries.map((boundary) => (
            <div key={boundary} className="rounded-2xl border border-white/10 bg-night/35 p-4">
              <p className="font-black text-white">{boundary}</p>
            </div>
          ))}
        </div>
      </section>
    </ProductPageShell>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">{label}</p>
      <p className="mt-2 text-lg font-black leading-tight text-white">{value}</p>
    </div>
  );
}

function toneForSeverity(severity: DriftSeverity) {
  if (severity === "High") return "rose";
  if (severity === "Moderate") return "amber";
  return "mint";
}

function toneForHealthSignal(signal: ModelHealthSignal) {
  if (signal === "Stable") return "mint";
  if (signal === "Monitoring") return "blue";
  if (signal === "Needs Review") return "amber";
  return "neutral";
}
