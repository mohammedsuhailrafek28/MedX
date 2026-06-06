import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { getModel, models, type ModelHealth } from "@/lib/product-platform";

export function generateStaticParams() {
  return models.map((model) => ({ slug: model.slug }));
}

export default async function ModelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = getModel(slug);

  if (!model) {
    notFound();
  }

  return (
    <ProductPageShell>
      <Link href="/models" className="text-sm font-bold text-med-mint">
        Back to models
      </Link>
      <section className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={toneForHealth(model.status)}>{model.status}</Badge>
            <Badge>{model.version}</Badge>
          </div>
          <h1 className="mt-5 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            {model.name}
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">{model.overview}</p>
        </div>
        <MotionCard>
          <p className="eyebrow">Model health</p>
          <p className="mt-4 text-5xl font-black">{model.status}</p>
          <p className="mt-3 text-sm leading-6 text-white/65">Last updated {model.lastUpdated}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/models/${model.slug}/monitoring`}
              className="inline-flex min-h-11 items-center rounded-full border border-med-blue/35 bg-med-blue/10 px-5 text-sm font-black text-med-blue transition hover:border-med-blue/70 hover:bg-med-blue/15"
            >
              View model health
            </Link>
            <Link
              href={`/models/${model.slug}/explainability`}
              className="inline-flex min-h-11 items-center rounded-full border border-med-mint/35 bg-med-mint/10 px-5 text-sm font-black text-med-mint transition hover:border-med-mint/70 hover:bg-med-mint/15"
            >
              View explainability demo
            </Link>
          </div>
        </MotionCard>
      </section>

      <section className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <InfoCard title="Evidence" value={model.evidence} description="Evidence reports attached for review." />
        <InfoCard title="Explainability" value={model.explainability} description="Explanation evidence for model review." />
        <InfoCard title="Readiness" value={model.readiness} description="Current readiness boundary." />
        <InfoCard title="Privacy" value={model.privacyStrength} description="Patient data remains institution-controlled." />
        <InfoCard title="Model Quality" value={model.qualityScore} description="Product-level quality signal." />
        <InfoCard title="Research Foundation" value={model.researchStatus} description="Research context behind this model." />
        <InfoCard
          title="Health Status"
          value={model.monitoringDemo.healthStatus}
          description="Demo monitoring signal for model review."
        />
      </section>

      <section className="mt-14">
        <p className="eyebrow">Timeline</p>
        <div className="mt-6 grid gap-4">
          {model.timeline.map((event, index) => (
            <div key={event} className="surface-soft flex items-center gap-4 p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                {index + 1}
              </span>
              <p className="font-bold text-white">{event}</p>
            </div>
          ))}
        </div>
      </section>
    </ProductPageShell>
  );
}

function InfoCard({ title, value, description }: { title: string; value: string; description: string }) {
  return (
    <MotionCard>
      <p className="text-sm text-white/55">{title}</p>
      <p className="mt-3 text-3xl font-black">{value}</p>
      <p className="mt-3 text-sm leading-6 text-white/65">{description}</p>
    </MotionCard>
  );
}

function toneForHealth(status: ModelHealth) {
  if (status === "Healthy") return "mint";
  if (status === "Monitoring") return "blue";
  if (status === "Experimental") return "amber";
  return "rose";
}
