import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback, type ApiModelExplainabilitySurface } from "@/lib/api";
import { getModel, models } from "@/lib/product-platform";

export function generateStaticParams() {
  return models.map((model) => ({ slug: model.slug }));
}

export default async function ModelExplainabilityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = getModel(slug);

  if (!model) {
    notFound();
  }

  const fallbackExplainability: ApiModelExplainabilitySurface = {
    slug: model.slug,
    modelName: model.name,
    version: model.version,
    explanationDemo: model.explanationDemo,
    limits: [
      "Heatmaps are not medical proof.",
      "Explainability does not equal correctness.",
      "Human review is required.",
      "Clinical validation is not complete."
    ]
  };
  const explainabilityResult = await withApiFallback(() => medxApi.modelExplainability(model.slug), fallbackExplainability);
  const explainability = explainabilityResult.data;
  const demo = explainability.explanationDemo;

  return (
    <ProductPageShell>
      <Link href={`/models/${model.slug}`} className="text-sm font-bold text-med-mint">
        Back to model
      </Link>

      <section className="mt-8 grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-end">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="amber">Demonstration view</Badge>
            <Badge tone="rose">Not clinical interpretation</Badge>
          </div>
          <h1 className="mt-5 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            Clinical review support demo for {explainability.modelName}
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
            MedX shows how a doctor or review team could inspect a model signal with visual context, version
            history, privacy status, and documented limits. This page uses simulated demonstration data only.
          </p>
          <div className="mt-5">
            <ApiStatusIndicator status={explainabilityResult.status} error={explainabilityResult.error?.message ?? null} />
          </div>
        </div>

        <MotionCard className="border-med-amber/25">
          <p className="eyebrow">Decision Support Demo</p>
          <p className="mt-4 text-sm text-white/55">Model</p>
          <p className="mt-2 text-2xl font-black text-white">{explainability.modelName}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Signal label="Prediction" value={demo.prediction} />
            <Signal label="Confidence" value={demo.confidence} />
            <Signal label="Status" value={demo.status} />
            <Signal label="Human review" value="Required" />
          </div>
        </MotionCard>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <MotionCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Visual Evidence Panel</p>
          <h2 className="mt-3 text-3xl font-black text-white">Review region highlighting</h2>
            </div>
            <Badge tone="amber">Placeholder heatmap</Badge>
          </div>
          <div className="mt-8 overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
            <div className="relative mx-auto aspect-[4/3] max-w-xl overflow-hidden rounded-[1.5rem] border border-white/10 bg-[radial-gradient(circle_at_52%_42%,rgba(112,224,202,0.32),transparent_18%),radial-gradient(circle_at_60%_48%,rgba(248,188,92,0.34),transparent_15%),linear-gradient(145deg,rgba(255,255,255,0.10),rgba(255,255,255,0.02))]">
              <div className="absolute inset-x-[23%] bottom-[12%] top-[10%] rounded-full border border-white/15 bg-white/[0.03]" />
              <div className="absolute left-[50%] top-[9%] h-[78%] w-px bg-white/10" />
              <div className="absolute right-[24%] top-[26%] h-24 w-28 rounded-full border border-med-amber/50 bg-med-amber/25 blur-[1px]" />
              <div className="absolute bottom-4 left-4 rounded-full border border-white/10 bg-night/65 px-4 py-2 text-xs font-bold text-white/75">
                Demo image area
              </div>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-white/65">
            Highlighted region: {demo.highlightedRegion}. This is not a patient image and is not medical proof.
          </p>
        </MotionCard>

        <div className="grid gap-5">
          <MotionCard>
            <p className="eyebrow">Why This Matters</p>
            <p className="mt-4 text-2xl font-black leading-tight text-white">Doctors need review context, not blind scores.</p>
            <p className="mt-4 text-sm leading-6 text-white/68">
              Explainability supports clinical review by placing a model signal next to version history, evidence,
              privacy status, and human review requirements. It is decision support context, not a diagnosis.
            </p>
          </MotionCard>

          <MotionCard className="border-med-amber/25">
            <p className="eyebrow">Explanation Limits</p>
            <div className="mt-5 grid gap-3">
              {explainability.limits.map((limit) => (
                <div key={limit} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-sm font-bold text-white/80">{limit}</p>
                </div>
              ))}
            </div>
          </MotionCard>
        </div>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Evidence Signals</p>
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <InfoCard title="Confidence" value={demo.confidence} />
          <InfoCard title="Highlighted region" value={demo.highlightedRegion} />
          <InfoCard title="Model version" value={explainability.version} />
          <InfoCard title="Evidence report" value={demo.evidenceReport} />
          <InfoCard title="Privacy status" value={demo.privacyStatus} />
          <InfoCard title="Human review required" value="Yes" />
        </div>
      </section>

      <section className="mt-14 rounded-[2rem] border border-med-blue/25 bg-med-blue/10 p-6 md:p-8">
        <Badge tone="blue">Research foundation</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">For technical details, see Research Hub.</h2>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-white/70">
          The public model page keeps the language simple. Researchers can inspect benchmark evidence, method
          comparisons, and documented limitations in the research surfaces.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/research"
            className="inline-flex min-h-11 items-center rounded-full border border-med-blue/35 bg-med-blue/10 px-5 text-sm font-black text-med-blue transition hover:border-med-blue/70 hover:bg-med-blue/15"
          >
            Open Research Hub
          </Link>
          <Link
            href="/dashboard/fedmed"
            className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-white/5 px-5 text-sm font-black text-white/75 transition hover:border-white/30 hover:bg-white/10"
          >
            View FedMed evidence
          </Link>
        </div>
      </section>
    </ProductPageShell>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">{label}</p>
      <p className="mt-2 text-lg font-black text-white">{value}</p>
    </div>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <MotionCard>
      <p className="text-sm text-white/55">{title}</p>
      <p className="mt-3 text-2xl font-black leading-tight text-white">{value}</p>
    </MotionCard>
  );
}
