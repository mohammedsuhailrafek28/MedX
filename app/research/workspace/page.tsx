import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { experimentCards, modelComparisonCards } from "@/lib/product-platform";
import { loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default function ResearchWorkspacePage() {
  const evidence = loadFedMedEvidence();

  return (
    <ProductPageShell>
      <p className="eyebrow">Experiment Workspace</p>
      <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
        FedMed research evidence, organized for researchers.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        A quiet technical workspace for researchers, ML engineers, and professors to inspect completed experiments,
        evidence reports, and limitations.
      </p>

      <section className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {experimentCards.map((experiment) => (
          <MotionCard key={experiment.name}>
            <Badge tone="mint">{experiment.status}</Badge>
            <h2 className="mt-4 text-2xl font-black">{experiment.name}</h2>
            <dl className="mt-5 grid gap-3 text-sm text-white/70">
              <Row label="Completed runs" value={experiment.completedRuns} />
              <Row label="Dataset" value={experiment.dataset} />
              <Row label="Seeds" value={experiment.seeds} />
              <Row label="Evidence reports" value={experiment.evidenceReports} />
              <Row label="Calibration availability" value={experiment.calibration} />
            </dl>
          </MotionCard>
        ))}
      </section>

      <section className="mt-14 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <MotionCard>
          <Badge tone="blue">Benchmark summary</Badge>
          <h2 className="mt-4 text-4xl font-black">FedMed research foundation</h2>
          <div className="mt-6 grid gap-3 text-sm text-white/72">
            <Row label="Benchmark runs" value={`${evidence.completedBenchmarkCount}/${evidence.totalBenchmarkRuns}`} />
            <Row label="Seeds" value={evidence.seeds.join(", ")} />
            <Row label="Failures" value={String(evidence.failureCount)} />
            <Row label="Dataset" value={`${evidence.dataset} real dataset`} />
            <Row label="Limitations" value="Documented" />
            <Row label="Calibration limitations" value="Documented" />
            <Row label="Research foundation" value="FedMed" />
          </div>
        </MotionCard>
        <div>
          <p className="eyebrow">Compare models</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {modelComparisonCards.map(([label, value]) => (
              <MotionCard key={label}>
                <p className="text-sm text-white/55">{label}</p>
                <p className="mt-3 text-3xl font-black">{value}</p>
              </MotionCard>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/dashboard/fedmed" className="rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night">
          Open benchmark viewer
        </Link>
        <Link href="/dashboard/artifacts" className="rounded-lg border border-white/15 px-4 py-2 text-sm font-black text-white">
          Open research reports
        </Link>
      </div>
    </ProductPageShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/5 p-3">
      <dt className="text-white/50">{label}</dt>
      <dd className="text-right font-bold text-white">{value}</dd>
    </div>
  );
}
