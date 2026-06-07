import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { MotionSection } from "@/components/MotionSection";
import { TopNav } from "@/components/TopNav";
import { loadFedMedEvidence } from "@/lib/fedmed-artifacts";
import { hospitalAdminFlow, productModules, researcherFlow, screenshotPlaceholders } from "@/lib/product-platform";

const failureStories = [
  ["Data lives in silos.", "Every hospital sees a different slice of reality. Progress slows when learning cannot cross institutional boundaries."],
  ["Hospitals cannot easily collaborate.", "The people who need to work together are separated by privacy, governance, and operational friction."],
  ["Trust is difficult.", "A model score is not enough. Clinicians and administrators need evidence, limits, and a clear record of how claims were made."],
  ["AI systems feel like black boxes.", "Without explanation and review, healthcare teams are asked to trust systems they cannot inspect."],
  ["Evidence is fragmented.", "Reports, charts, limitations, and readiness notes often live away from the product decisions they should inform."],
  ["Compliance concerns slow adoption.", "Even useful research cannot move forward when privacy, audit, and clinical validation gaps are unclear."]
];

const howItWorks = [
  "Institution A",
  "Institution B",
  "Institution C",
  "Collaborative Workspace",
  "Privacy Layer",
  "Research Foundation",
  "Evidence Reports",
  "Shared Progress"
];

const futureSteps = [
  ["Short term", "Collaborative workspaces, evidence generation, and research integration."],
  ["Medium term", "Institution partnerships, model registries, and privacy-aware AI workflows."],
  ["Long term", "A platform where healthcare institutions build AI together without centralizing patient data."]
];

export default function LandingPage() {
  const evidence = loadFedMedEvidence();

  return (
    <main>
      <TopNav />

      <MotionSection className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-end lg:py-24">
        <div>
          <Badge tone="mint">Collaborative healthcare AI platform</Badge>
          <h1 className="mt-6 max-w-5xl text-5xl font-black leading-[0.95] tracking-normal text-white md:text-7xl">
            Build Healthcare AI Together. Without Sharing Patient Data.
          </h1>
          <p className="mt-6 max-w-3xl text-xl leading-8 text-white/70">
            MedX is a vision for how hospitals, researchers, and healthcare organizations can improve AI together
            while keeping patient data inside the institutions that protect it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/mission-control" className="rounded-lg bg-med-mint px-5 py-3 text-sm font-black text-night">
              Open Mission Control
            </Link>
            <Link href="/research" className="rounded-lg border border-white/15 px-5 py-3 text-sm font-black text-white">
              Read the science
            </Link>
          </div>
        </div>
        <MotionCard>
          <p className="eyebrow">Why MedX exists</p>
          <h2 className="mt-3 text-3xl font-black tracking-normal">
            Progress in healthcare AI should not require surrendering patient data.
          </h2>
          <p className="mt-4 leading-7 text-white/70">
            Collaboration in healthcare is broken. MedX exists to make shared progress possible without turning
            privacy, evidence, or trust into afterthoughts.
          </p>
        </MotionCard>
      </MotionSection>

      <section id="why-healthcare-ai-fails" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">Why healthcare AI fails</p>
        <h2 className="mt-3 max-w-4xl text-4xl font-black tracking-normal">
          The problem is not only model quality. It is how institutions are forced to work.
        </h2>
        <div className="mt-8 divide-y divide-white/10 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
          {failureStories.map(([title, description]) => (
            <div key={title} className="grid gap-3 p-5 md:grid-cols-[0.38fr_0.62fr] md:items-start md:p-6">
              <h3 className="text-xl font-black text-white">{title}</h3>
              <p className="text-sm leading-6 text-white/65">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="why-medx-exists" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="surface-soft p-8 md:p-10">
          <Badge tone="blue">Why MedX exists</Badge>
          <h2 className="mt-4 max-w-4xl text-4xl font-black tracking-normal">
            Healthcare AI needs a place where institutions can work together without giving up control.
          </h2>
          <p className="mt-5 max-w-4xl text-lg leading-8 text-white/70">
            MedX is not here because federated learning is interesting. It is here because hospitals need a credible
            way to collaborate, review evidence, understand limitations, and move carefully without centralizing raw
            patient data.
          </p>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">How MedX works</p>
        <h2 className="mt-3 max-w-4xl text-4xl font-black tracking-normal">
          A shared path from separate institutions to shared progress.
        </h2>
        <div className="mt-8 rounded-lg border border-white/10 bg-white/[0.035] p-4 md:p-5">
          <div className="grid gap-3 md:grid-cols-4">
          {howItWorks.map((step, index) => (
            <div
              key={step}
              className={`rounded-lg border p-4 ${
                index < 3 ? "border-med-blue/20 bg-med-blue/10" : "border-med-mint/20 bg-med-mint/10"
              }`}
            >
              <Badge tone={index < 3 ? "blue" : "mint"}>{index < 3 ? "Institution" : `Step ${index - 2}`}</Badge>
              <p className="mt-4 text-lg font-black leading-7">{step}</p>
              {index < howItWorks.length - 1 ? <p className="mt-3 text-sm text-white/40">Next</p> : null}
            </div>
          ))}
          </div>
        </div>
      </section>

      <section id="workflow" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <MotionCard>
            <Badge tone="mint">Hospital admin flow</Badge>
            <h2 className="mt-4 text-4xl font-black tracking-normal">From workspace to evidence-backed reports.</h2>
            <div className="mt-6 grid gap-3">
              {hospitalAdminFlow.map((step, index) => (
                <div key={step} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                    {index + 1}
                  </span>
                  <p className="font-black text-white">{step}</p>
                </div>
              ))}
            </div>
          </MotionCard>
          <MotionCard>
            <Badge tone="blue">Researcher flow</Badge>
            <h2 className="mt-4 text-4xl font-black tracking-normal">A technical path remains available.</h2>
            <div className="mt-6 grid gap-3">
              {researcherFlow.map((step, index) => (
                <div key={step} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-med-blue/35 bg-med-blue/10 text-sm font-black text-med-blue">
                    {index + 1}
                  </span>
                  <p className="font-black text-white">{step}</p>
                </div>
              ))}
            </div>
          </MotionCard>
        </div>
      </section>

      <section id="modules" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">Platform modules</p>
        <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
          {productModules.map((module) => (
            <div
              key={module.title}
              className="grid gap-3 border-b border-white/10 p-5 last:border-b-0 md:grid-cols-[0.32fr_0.68fr] md:p-6"
            >
              <h3 className="text-xl font-black">{module.title}</h3>
              <p className="text-sm leading-6 text-white/65">{module.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="research-you-can-verify" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
          <MotionCard>
            <Badge tone="mint">Research you can verify</Badge>
            <h2 className="mt-4 text-4xl font-black tracking-normal">Quiet evidence, not marketing theater.</h2>
            <p className="mt-4 leading-7 text-white/70">
              The current MedX evidence layer is powered by FedMed research reports. The numbers are shown with
              limitations, not hidden behind claims.
            </p>
            <Link href="/research" className="mt-5 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night">
              Open Research Hub
            </Link>
          </MotionCard>
          <div className="rounded-lg border border-white/10 bg-white/[0.035] p-5">
            {[
              ["Benchmark runs", evidence.executiveSummary.benchmarkCompletion],
              ["Dataset", "Real ChestMNIST"],
              ["Seeds", evidence.seeds.join(", ")],
              ["Failures", String(evidence.failureCount)],
              ["Limitations", "Documented"],
              ["Decision threshold limits", "Documented"]
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-4 border-b border-white/10 py-4 first:pt-0 last:border-b-0 last:pb-0"
              >
                <p className="text-sm text-white/55">{label}</p>
                <p className="text-right text-xl font-black text-white">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="honesty" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="surface-soft border-med-amber/30 p-8 md:p-10">
          <Badge tone="amber">Honesty</Badge>
          <h2 className="mt-4 max-w-4xl text-5xl font-black leading-tight tracking-normal">
            What MedX Does Not Claim
          </h2>
          <p className="mt-5 max-w-4xl text-lg leading-8 text-white/70">
            Trust is earned through evidence. MedX is designed to make evidence and limitations visible before any
            institution treats a model as ready.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {[
              "Not diagnostic software.",
              "Not clinical deployment.",
              "Not HIPAA/GDPR certified.",
              "Not a replacement for medical review.",
              "Not a substitute for clinical validation."
            ].map((item) => (
              <span
                key={item}
                className="rounded-full border border-med-amber/25 bg-night/35 px-4 py-3 text-sm font-black text-white"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="screenshots" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">Competition screenshots</p>
        <h2 className="mt-3 max-w-4xl text-4xl font-black tracking-normal">
          Presentation placeholders are ready for the product story.
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {screenshotPlaceholders.map((label) => (
            <MotionCard key={label}>
              <Badge tone="neutral">Screenshot placeholder</Badge>
              <p className="mt-4 text-xl font-black">{label}</p>
            </MotionCard>
          ))}
        </div>
      </section>

      <section id="future" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">The future</p>
        <h2 className="mt-3 max-w-4xl text-4xl font-black tracking-normal">
          A platform where healthcare institutions build AI together without centralizing patient data.
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {futureSteps.map(([horizon, description]) => (
            <MotionCard key={horizon}>
              <Badge tone="blue">{horizon}</Badge>
              <p className="mt-4 text-lg font-black leading-7">{description}</p>
            </MotionCard>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-7xl px-5 pb-10 pt-4 text-sm text-white/50 sm:px-8">
        MedX is a product platform MVP around FedMed research reports. It is not clinical diagnostic software,
        not HIPAA/GDPR certified, and not production deployment.{" "}
        <Link href="/claims" className="font-bold text-med-mint">
          Read claims and boundaries.
        </Link>
      </footer>
    </main>
  );
}
