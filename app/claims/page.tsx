import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback, type ApiClaimsSurface } from "@/lib/api";

const claims = [
  "MedX is a product platform MVP for collaborative healthcare AI workflows.",
  "MedX can display imported FedMed research artifacts and benchmark summaries.",
  "MedX can organize simulated workspaces, models, privacy status, evidence, explainability, and model health views.",
  "MedX is designed around the principle that patient data should remain inside participating institutions."
];

const nonClaims = [
  "MedX is not diagnostic software.",
  "MedX is not a production clinical deployment.",
  "MedX is not HIPAA or GDPR certified.",
  "MedX is not regulatory monitoring.",
  "MedX is not patient safety certification.",
  "MedX is not a replacement for medical review or clinical governance."
];

const boundaries = [
  {
    title: "Clinical boundaries",
    description:
      "Current pages support product storytelling and review workflows only. They do not provide clinical decisions, diagnosis, treatment recommendations, or patient safety assurance."
  },
  {
    title: "Research boundaries",
    description: "FedMed artifacts are research evidence. Benchmark results are not clinical validation and must be read with the documented limitations."
  },
  {
    title: "Compliance boundaries",
    description: "Compliance surfaces track gaps and readiness questions. They do not certify HIPAA, GDPR, audit readiness, security controls, or legal compliance."
  },
  {
    title: "Demo boundaries",
    description: "Workspaces, hospital network, explainability, and monitoring surfaces use simulated product data unless an imported artifact explicitly says otherwise."
  }
];

const fallbackClaims: ApiClaimsSurface = {
  claims,
  nonClaims,
  boundaries
};

export default async function ClaimsPage() {
  const claimsResult = await withApiFallback(() => medxApi.claims(), fallbackClaims);
  const claimsSurface = claimsResult.data;

  return (
    <ProductPageShell>
      <p className="eyebrow">Claims and Boundaries</p>
      <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
        One place for what MedX can and cannot claim.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        MedX should earn trust by being specific. This page is the source of truth for product, research, clinical,
        and compliance boundaries.
      </p>
      <div className="mt-5">
        <ApiStatusIndicator status={claimsResult.status} error={claimsResult.error?.message ?? null} />
      </div>

      <section className="mt-12 grid gap-6 lg:grid-cols-2">
        <MotionCard>
          <Badge tone="mint">What MedX claims</Badge>
          <div className="mt-6 grid gap-3">
            {claimsSurface.claims.map((claim) => (
              <div key={claim} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm font-bold leading-6 text-white/82">{claim}</p>
              </div>
            ))}
          </div>
        </MotionCard>
        <MotionCard className="border-med-amber/25">
          <Badge tone="amber">What MedX does not claim</Badge>
          <div className="mt-6 grid gap-3">
            {claimsSurface.nonClaims.map((claim) => (
              <div key={claim} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm font-bold leading-6 text-white/82">{claim}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-14 grid gap-5 md:grid-cols-2">
        {claimsSurface.boundaries.map((boundary) => (
          <MotionCard key={boundary.title}>
            <Badge tone="blue">{boundary.title}</Badge>
            <p className="mt-4 text-sm leading-6 text-white/68">{boundary.description}</p>
          </MotionCard>
        ))}
      </section>
    </ProductPageShell>
  );
}
