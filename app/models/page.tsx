import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { ResearchModelWizard } from "@/components/ResearchModelWizard";
import { modelRegistryMetrics, models, type ModelHealth } from "@/lib/product-platform";

export default function ModelsPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Model Registry</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        A registry for healthcare AI models, evidence, privacy, and progress.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        MedX presents models the way healthcare teams need to review them: quality, evidence, explainability,
        privacy strength, readiness, version, and progress.
      </p>

      <ResearchModelWizard />

      <div className="mt-10 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-6">
        {modelRegistryMetrics.map(([label, value]) => (
          <div key={label} className="p-5">
            <p className="text-sm text-white/55">{label}</p>
            <p className="mt-3 text-3xl font-black">{value}</p>
          </div>
        ))}
        </div>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {models.map((model) => (
          <MotionCard key={model.slug}>
            <div className="flex flex-wrap gap-2">
              <Badge tone={toneForHealth(model.status)}>{model.status}</Badge>
              <Badge>{model.version}</Badge>
            </div>
            <h2 className="mt-4 text-3xl font-black">{model.name}</h2>
            <p className="mt-3 leading-7 text-white/68">{model.overview}</p>
            <dl className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035] text-sm text-white/70">
              <Row label="Evidence" value={model.evidence} />
              <Row label="Explainability" value={model.explainability} />
              <Row label="Privacy Strength" value={model.privacyStrength} />
              <Row label="Research Status" value={model.researchStatus} />
              <Row label="Quality Score" value={model.qualityScore} />
              <Row label="Last Updated" value={model.lastUpdated} />
            </dl>
            <Link
              href={`/models/${model.slug}`}
              className="mt-6 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night"
            >
              Open model
            </Link>
          </MotionCard>
        ))}
      </div>
    </ProductPageShell>
  );
}

function toneForHealth(status: ModelHealth) {
  if (status === "Healthy") return "mint";
  if (status === "Monitoring") return "blue";
  if (status === "Experimental") return "amber";
  return "rose";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 p-3 last:border-b-0">
      <dt className="text-white/50">{label}</dt>
      <dd className="text-right font-bold text-white">{value}</dd>
    </div>
  );
}
