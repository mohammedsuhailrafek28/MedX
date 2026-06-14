import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/Badge";
import { GovernanceReview } from "@/components/GovernanceReview";
import { LiveModelDetailPanel } from "@/components/LiveModelDetailPanel";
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

  const owner = ownerForModel(model.slug);
  const evidenceCount = evidenceReportsForModel(model.evidence);
  const benchmarkStatus = model.evidence === "Available" ? "Available" : "Pending";

  return (
    <ProductPageShell>
      <Link href="/models" className="text-sm font-bold text-med-mint">
        Back to models
      </Link>

      <section className="mt-8 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={toneForHealth(model.status)}>{model.status}</Badge>
            <Badge>{model.version}</Badge>
            <Badge tone="blue">{model.researchStatus}</Badge>
            <Badge tone="neutral">{owner}</Badge>
          </div>
          <h1 className="mt-5 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            {model.name}
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">{model.overview}</p>
        </div>
        <MotionCard>
          <p className="eyebrow">Model card</p>
          <div className="mt-5 space-y-4">
            <MetaRow label="Version" value={model.version} />
            <MetaRow label="Status" value={model.status} />
            <MetaRow label="Research maturity" value={model.researchStatus} />
            <MetaRow label="Workspace / owner" value={owner} />
            <MetaRow label="Last updated" value={model.lastUpdated} />
          </div>
        </MotionCard>
      </section>

      <LiveModelDetailPanel slug={model.slug} fallbackModel={model} />

      <section className="mt-14">
        <p className="eyebrow">Readiness summary</p>
        <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
          <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-5">
            <SummaryCell title="Evidence" value={model.evidence} description="Research evidence is attached for review." />
            <SummaryCell title="Explainability" value={model.explainability} description="Review support is available as a demo view." />
            <SummaryCell title="Privacy" value={model.privacyStrength} description="Patient data remains institution-controlled." />
            <SummaryCell
              title="Monitoring"
              value={model.monitoringDemo.healthStatus}
              description="Demo health signals indicate review needs."
            />
            <SummaryCell title="Human review" value="Required" description="MedX does not replace medical review." />
          </div>
        </div>
      </section>

      <GovernanceReview model={model} />

      <section className="mt-14">
        <p className="eyebrow">Model lifecycle</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modelLifecycle.map((event, index) => (
            <div key={event} className="surface-soft flex min-h-28 items-start gap-4 p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                {index + 1}
              </span>
              <div>
                <p className="font-bold text-white">{event}</p>
                <p className="mt-2 text-sm leading-6 text-white/58">{lifecycleDescription(event)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="eyebrow">Evidence</p>
          <h2 className="mt-4 text-3xl font-black text-white">What is available for review</h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/64">
            This model card separates measured research evidence from product aspiration. Evidence status does not imply
            clinical validation or deployment readiness.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <InfoCard title="Evidence reports" value={evidenceCount} description="Reports available from the research layer." />
          <InfoCard title="Benchmark" value={benchmarkStatus} description="Research benchmark availability for this model." />
          <InfoCard
            title="Decision threshold"
            value="Limitation documented"
            description="Threshold behavior requires further analysis before clinical use."
          />
          <InfoCard
            title="Healthcare readiness"
            value="Gap-tracked"
            description="Readiness gaps are documented, not certified."
          />
        </div>
      </section>

      <section className="mt-14 grid gap-5 lg:grid-cols-2">
        <ActionCard
          title="Evidence Artifact"
          value="Parse and review evidence"
          description="Open the evidence analyzer to process benchmark reports, metric notes, calibration analysis, or readiness gaps."
          href="/evidence/analyze"
          cta="Analyze Evidence Artifact"
          tone="mint"
        />
        <ActionCard
          title="Explainability"
          value="Review support, not proof"
          description="Open a demonstration view showing how explanation evidence would support human review."
          href={`/models/${model.slug}/explainability`}
          cta="View explainability demo"
          tone="mint"
        />
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-2">
        <ActionCard
          title="Monitoring"
          value="Model health under review"
          description="Open demo monitoring signals for drift, institution variation, and recommended review actions."
          href={`/models/${model.slug}/monitoring`}
          cta="View model health"
          tone="blue"
        />
      </section>

      <section className="mt-14 rounded-2xl border border-white/12 bg-white/[0.045] p-6 md:p-8">
        <p className="eyebrow">Claim boundary</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <BoundaryItem title="Research only" description="This model card presents product and research evidence context." />
          <BoundaryItem title="Not diagnostic" description="It is not clinical diagnostic software or a medical decision maker." />
          <BoundaryItem
            title="Not clinical deployment"
            description="Clinical validation, governance, and compliance certification are not complete."
          />
        </div>
      </section>
    </ProductPageShell>
  );
}

const modelLifecycle = [
  "Concept review",
  "Research benchmark",
  "Evidence generated",
  "Explainability enabled",
  "Monitoring active",
  "Human review required",
];

function InfoCard({ title, value, description }: { title: string; value: string; description: string }) {
  return (
    <MotionCard>
      <p className="text-sm text-white/55">{title}</p>
      <p className="mt-3 text-3xl font-black">{value}</p>
      <p className="mt-3 text-sm leading-6 text-white/65">{description}</p>
    </MotionCard>
  );
}

function SummaryCell({ title, value, description }: { title: string; value: string; description: string }) {
  return (
    <div className="p-5">
      <p className="text-sm text-white/55">{title}</p>
      <p className="mt-3 text-2xl font-black text-white">{value}</p>
      <p className="mt-3 text-sm leading-6 text-white/60">{description}</p>
    </div>
  );
}

function ActionCard({
  title,
  value,
  description,
  href,
  cta,
  tone,
}: {
  title: string;
  value: string;
  description: string;
  href: string;
  cta: string;
  tone: "mint" | "blue";
}) {
  const toneClass =
    tone === "mint"
      ? "border-med-mint/35 bg-med-mint/10 text-med-mint hover:border-med-mint/70 hover:bg-med-mint/15"
      : "border-med-blue/35 bg-med-blue/10 text-med-blue hover:border-med-blue/70 hover:bg-med-blue/15";

  return (
    <MotionCard>
      <p className="eyebrow">{title}</p>
      <p className="mt-4 text-3xl font-black text-white">{value}</p>
      <p className="mt-3 text-sm leading-6 text-white/65">{description}</p>
      <Link
        href={href}
        className={`mt-6 inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-black transition ${toneClass}`}
      >
        {cta}
      </Link>
    </MotionCard>
  );
}

function BoundaryItem({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-night/45 p-5">
      <p className="font-black text-white">{title}</p>
      <p className="mt-2 text-sm leading-6 text-white/62">{description}</p>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2 border-b border-white/10 pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-sm text-white/55">{label}</span>
      <span className="text-sm font-black leading-6 text-white sm:text-right">{value}</span>
    </div>
  );
}

function ownerForModel(slug: string) {
  const owners: Record<string, string> = {
    "pneumonia-detection-v1-4": "Apollo Workspace",
    "pneumonia-detection-v1-5": "Apollo Collaborative Network",
    "chest-xray-foundation-model": "AIIMS Research Workspace",
    "retina-screening-v2": "Fortis Network",
    "brain-mri-foundation-model": "Mayo Collaborative Lab",
    "sepsis-risk-predictor": "Concept Review Workspace",
  };

  return owners[slug] ?? "MedX Research Workspace";
}

function evidenceReportsForModel(evidence: string) {
  if (evidence === "Available") return "6";
  if (evidence === "Pending") return "Pending";
  return "Unavailable";
}

function lifecycleDescription(event: string) {
  const descriptions: Record<string, string> = {
    "Concept review": "The model intent, owner, and review boundary are defined.",
    "Research benchmark": "Research evidence is evaluated before any product claim.",
    "Evidence generated": "Reports are attached for review and comparison.",
    "Explainability enabled": "Explanation demos support inspection by humans.",
    "Monitoring active": "Demo health signals track when review may be needed.",
    "Human review required": "Medical and governance review remain mandatory.",
  };

  return descriptions[event] ?? "Review status is documented for this model.";
}

function toneForHealth(status: ModelHealth) {
  if (status === "Healthy") return "mint";
  if (status === "Monitoring") return "blue";
  if (status === "Experimental") return "amber";
  return "rose";
}
