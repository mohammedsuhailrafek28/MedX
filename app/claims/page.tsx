import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";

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
  ["Clinical boundaries", "Current pages support product storytelling and review workflows only. They do not provide clinical decisions, diagnosis, treatment recommendations, or patient safety assurance."],
  ["Research boundaries", "FedMed artifacts are research evidence. Benchmark results are not clinical validation and must be read with the documented limitations."],
  ["Compliance boundaries", "Compliance surfaces track gaps and readiness questions. They do not certify HIPAA, GDPR, audit readiness, security controls, or legal compliance."],
  ["Demo boundaries", "Workspaces, hospital network, explainability, and monitoring surfaces use simulated product data unless an imported artifact explicitly says otherwise."]
];

export default function ClaimsPage() {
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

      <section className="mt-12 grid gap-6 lg:grid-cols-2">
        <MotionCard>
          <Badge tone="mint">What MedX claims</Badge>
          <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
            {claims.map((claim) => (
              <div key={claim} className="border-b border-white/10 p-4 last:border-b-0">
                <p className="text-sm font-bold leading-6 text-white/82">{claim}</p>
              </div>
            ))}
          </div>
        </MotionCard>
        <MotionCard className="border-med-amber/25">
          <Badge tone="amber">What MedX does not claim</Badge>
          <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
            {nonClaims.map((claim) => (
              <div key={claim} className="border-b border-white/10 p-4 last:border-b-0">
                <p className="text-sm font-bold leading-6 text-white/82">{claim}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>

      <section className="mt-14 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        {boundaries.map(([title, description]) => (
          <div key={title} className="grid gap-3 border-b border-white/10 p-5 last:border-b-0 md:grid-cols-[0.32fr_0.68fr] md:p-6">
            <Badge tone="blue">{title}</Badge>
            <p className="text-sm leading-6 text-white/68">{description}</p>
          </div>
        ))}
      </section>
    </ProductPageShell>
  );
}
