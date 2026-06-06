import Link from "next/link";
import { Badge } from "@/components/Badge";
import { ClaimBoundary } from "@/components/ClaimBoundary";
import { MotionCard } from "@/components/MotionCard";
import { MotionSection } from "@/components/MotionSection";
import { productModules } from "@/lib/data";

export default function LandingPage() {
  return (
    <main>
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
        <Link href="/" className="flex items-center gap-3 text-lg font-black">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-med-mint text-night">M</span>
          MedX
        </Link>
        <div className="hidden items-center gap-5 text-sm font-semibold text-white/60 md:flex">
          <a href="#problem">Problem</a>
          <a href="#solution">Solution</a>
          <a href="#proof">FedMed Proof</a>
          <Link href="/dashboard">Dashboard</Link>
        </div>
      </nav>

      <MotionSection className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-end lg:py-24">
        <div>
          <Badge tone="mint">Healthcare AI product platform</Badge>
          <h1 className="mt-6 max-w-5xl text-5xl font-black leading-[0.95] tracking-normal text-white md:text-7xl">
            The product operating layer for evidence-first healthcare AI.
          </h1>
          <p className="mt-6 max-w-3xl text-xl leading-8 text-white/70">
            MedX wraps FedMed research artifacts in a premium platform experience: executive evidence,
            role-aware dashboards, compliance gaps, and readable reports without inflated medical claims.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard" className="rounded-lg bg-med-mint px-5 py-3 text-sm font-black text-night">
              Open dashboard
            </Link>
            <a href="#honesty" className="rounded-lg border border-white/15 px-5 py-3 text-sm font-black text-white">
              View claim boundaries
            </a>
          </div>
        </div>
        <MotionCard>
          <p className="eyebrow">FedMed relationship</p>
          <h2 className="mt-3 text-3xl font-black tracking-normal">FedMed proves the research. MedX tells the product story.</h2>
          <p className="mt-4 leading-7 text-white/70">
            MedX consumes exported FedMed artifacts through an integration boundary. It does not copy FedMed
            training code or claim clinical readiness from research benchmarks.
          </p>
        </MotionCard>
      </MotionSection>

      <section id="problem" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">Problem</p>
        <h2 className="mt-3 max-w-4xl text-4xl font-black tracking-normal">
          Healthcare AI evidence is scattered across model code, reports, metrics, and governance caveats.
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {["Hospitals need privacy-preserving collaboration.", "Researchers need visible evidence and limitations.", "Admins need gap tracking before claims."].map((text) => (
            <MotionCard key={text}>
              <p className="text-lg font-bold">{text}</p>
            </MotionCard>
          ))}
        </div>
      </section>

      <section id="solution" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <p className="eyebrow">Solution</p>
        <div className="grid gap-4 md:grid-cols-4">
          {productModules.map((module) => (
            <MotionCard key={module.title}>
              <h3 className="text-xl font-black">{module.title}</h3>
              <p className="mt-3 text-sm leading-6 text-white/65">{module.description}</p>
            </MotionCard>
          ))}
        </div>
      </section>

      <section id="proof" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-5 lg:grid-cols-2">
          <MotionCard>
            <Badge tone="blue">FedMed research proof</Badge>
            <h2 className="mt-4 text-4xl font-black tracking-normal">Real benchmark evidence, presented with restraint.</h2>
            <p className="mt-4 leading-7 text-white/70">
              MedX is designed to show ROC-AUC, F1, DP epsilon, calibration caveats, and research limitations
              from exported FedMed artifacts.
            </p>
          </MotionCard>
          <ClaimBoundary />
        </div>
      </section>

      <section id="honesty" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="surface-soft p-8">
          <Badge tone="amber">Limitations and honesty</Badge>
          <h2 className="mt-4 text-4xl font-black tracking-normal">The restraint is part of the product.</h2>
          <p className="mt-4 max-w-4xl text-lg leading-8 text-white/70">
            This MVP is a product shell. It does not provide production deployment, clinical validation,
            HIPAA compliance, GDPR compliance, or regulated diagnostic workflows.
          </p>
        </div>
      </section>
      <footer className="mx-auto max-w-7xl px-5 pb-10 pt-4 text-sm text-white/50 sm:px-8">
        MedX is an evidence-led platform MVP around FedMed research artifacts. Research benchmark only; no clinical,
        compliance, production deployment, or diagnostic claims.
      </footer>
    </main>
  );
}
