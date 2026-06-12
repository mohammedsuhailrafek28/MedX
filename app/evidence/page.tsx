import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { formatMetric, loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default function EvidencePage() {
  const evidence = loadFedMedEvidence();
  const dpMethod = evidence.methods.find((method) => method.epsilon.mean !== null);

  return (
    <ProductPageShell>
      <p className="eyebrow">Evidence</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        Executive evidence for doctors, administrators, investors, and judges.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        High-level model quality evidence, reports, readiness signals, limitations, and risk summaries without requiring
        machine-learning knowledge.
      </p>
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <MotionCard>
          <p className="text-sm text-white/55">Evidence completion</p>
          <p className="mt-3 text-4xl font-black">{evidence.executiveSummary.benchmarkCompletion}</p>
          <p className="mt-3 text-sm text-white/65">Imported FedMed research evidence runs.</p>
        </MotionCard>
        <MotionCard>
          <p className="text-sm text-white/55">Dataset</p>
          <p className="mt-3 text-3xl font-black">{evidence.dataset}</p>
          <p className="mt-3 text-sm text-white/65">Real ChestMNIST research dataset, not synthetic data.</p>
        </MotionCard>
        <MotionCard>
          <p className="text-sm text-white/55">Privacy budget</p>
          <p className="mt-3 text-3xl font-black">{dpMethod ? formatMetric(dpMethod.epsilon) : "Unavailable"}</p>
          <p className="mt-3 text-sm text-white/65">Research privacy signal, not compliance certification.</p>
        </MotionCard>
        <MotionCard>
          <p className="text-sm text-white/55">Readiness</p>
          <p className="mt-3 text-3xl font-black">Research-only</p>
          <p className="mt-3 text-sm text-white/65">Not production or clinical deployment readiness.</p>
        </MotionCard>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <MotionCard>
          <Badge tone="amber">Strongest limitation</Badge>
          <h2 className="mt-4 text-3xl font-black">Decision threshold sensitivity.</h2>
          <p className="mt-4 leading-7 text-white/70">{evidence.executiveSummary.strongestLimitation}</p>
        </MotionCard>
        <MotionCard>
          <Badge tone="blue">Reports and risks</Badge>
          <h2 className="mt-4 text-3xl font-black">Evidence is inspectable.</h2>
          <p className="mt-4 leading-7 text-white/70">
            Evidence reports, model quality analysis, decision threshold analysis, and healthcare readiness gaps remain
            available in the Research Hub.
          </p>
          <Link href="/research" className="mt-5 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night">
            Open Research Hub
          </Link>
          <Link href="/evidence/analyze" className="ml-3 mt-5 inline-flex rounded-lg border border-med-blue/35 bg-med-blue/10 px-4 py-2 text-sm font-black text-med-blue">
            Analyze Evidence Artifact
          </Link>
        </MotionCard>
      </div>
    </ProductPageShell>
  );
}
