import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import {
  dataMovementSteps,
  privacyBudget,
  privacyClaimBoundaries,
  privacyOverview,
  trustControls
} from "@/lib/product-platform";

export default function PrivacyCenterPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Privacy Center</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        Patient data remains inside each institution.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        MedX is designed around a simple trust principle: hospitals can work together on healthcare AI without
        sending raw patient data into a shared product surface.
      </p>

      <section className="mt-10 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-5">
        {privacyOverview.map(([label, value]) => (
          <div key={label} className="p-5 xl:min-h-40">
            <p className="text-sm text-white/55">{label}</p>
            <p className="mt-4 text-2xl font-black leading-tight">{value}</p>
          </div>
        ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <MotionCard className="border-med-mint/25">
          <Badge tone="mint">{privacyBudget.label}</Badge>
          <p className="mt-5 text-5xl font-black text-white">{privacyBudget.status}</p>
          <p className="mt-3 text-sm font-bold text-med-mint">{privacyBudget.epsilon}</p>
          <p className="mt-5 text-sm leading-6 text-white/68">{privacyBudget.explanation}</p>
        </MotionCard>

        <MotionCard>
          <p className="eyebrow">Data Movement Map</p>
          <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
            <div className="grid gap-3">
              {dataMovementSteps.slice(0, 3).map((hospital) => (
                <div key={hospital} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-sm font-black text-white">{hospital}</p>
                  <p className="mt-1 text-xs text-white/55">Patient data stays local</p>
                </div>
              ))}
            </div>
            <div className="hidden h-px w-16 bg-med-mint/50 md:block" aria-hidden="true" />
            <div className="rounded-3xl border border-med-blue/25 bg-med-blue/10 p-5">
              <Badge tone="blue">Only model updates move</Badge>
              <p className="mt-4 text-3xl font-black leading-tight">Global model improves</p>
              <p className="mt-3 text-sm leading-6 text-white/65">
                The shared progress layer receives model updates and evidence signals, not raw patient records.
              </p>
            </div>
          </div>
        </MotionCard>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Trust Controls</p>
        <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
          {trustControls.map((control) => (
            <div key={control} className="flex items-center justify-between gap-4 border-b border-white/10 p-5 last:border-b-0">
              <p className="font-black leading-7 text-white">{control}</p>
              <Badge tone="mint">Available</Badge>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 rounded-[2rem] border border-med-amber/25 bg-med-amber/10 p-6 md:p-8">
        <Badge tone="amber">Claim boundary</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">What MedX does not claim</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {privacyClaimBoundaries.map((boundary) => (
            <div key={boundary} className="rounded-2xl border border-white/10 bg-night/35 p-4">
              <p className="font-black text-white">{boundary}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-3xl text-sm leading-6 text-white/70">
          MedX treats privacy, compliance, and clinical readiness as evidence questions. Trust is earned through
          documented limits, review workflows, and measured research artifacts.
        </p>
      </section>
    </ProductPageShell>
  );
}
