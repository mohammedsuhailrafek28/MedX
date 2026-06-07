import Link from "next/link";
import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback, type ApiEvidenceSurface } from "@/lib/api";
import { formatMetric, loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default async function EvidencePage() {
  const evidence = loadFedMedEvidence();
  const dpMethod = evidence.methods.find((method) => method.epsilon.mean !== null);
  const fallbackEvidence: ApiEvidenceSurface = {
    cards: [
      {
        label: "Evidence completion",
        value: evidence.executiveSummary.benchmarkCompletion,
        detail: "Imported FedMed research evidence runs."
      },
      {
        label: "Dataset",
        value: evidence.dataset,
        detail: "Real ChestMNIST research dataset, not synthetic data."
      },
      {
        label: "Privacy budget",
        value: dpMethod ? formatMetric(dpMethod.epsilon) : "Unavailable",
        detail: "Research privacy signal, not compliance certification."
      },
      {
        label: "Readiness",
        value: "Research-only",
        detail: "Not production or clinical deployment readiness."
      }
    ],
    strongestLimitation: evidence.executiveSummary.strongestLimitation,
    reportSummary:
      "Evidence reports, model quality analysis, decision threshold analysis, and healthcare readiness gaps remain available in the Research Hub.",
    claimBoundary: "Research evidence only; not clinical validation, diagnostic software, or compliance certification."
  };
  const evidenceResult = await withApiFallback(() => medxApi.evidence(), fallbackEvidence);
  const evidenceSurface = evidenceResult.data;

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
      <div className="mt-5">
        <ApiStatusIndicator status={evidenceResult.status} error={evidenceResult.error?.message ?? null} />
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {evidenceSurface.cards.map((card) => (
          <MotionCard key={card.label}>
            <p className="text-sm text-white/55">{card.label}</p>
            <p className="mt-3 text-3xl font-black">{card.value}</p>
            <p className="mt-3 text-sm text-white/65">{card.detail}</p>
          </MotionCard>
        ))}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <MotionCard>
          <Badge tone="amber">Strongest limitation</Badge>
          <h2 className="mt-4 text-3xl font-black">Decision threshold sensitivity.</h2>
          <p className="mt-4 leading-7 text-white/70">{evidenceSurface.strongestLimitation}</p>
        </MotionCard>
        <MotionCard>
          <Badge tone="blue">Reports and risks</Badge>
          <h2 className="mt-4 text-3xl font-black">Evidence is inspectable.</h2>
          <p className="mt-4 leading-7 text-white/70">
            {evidenceSurface.reportSummary}
          </p>
          <Link href="/research" className="mt-5 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night">
            Open Research Hub
          </Link>
        </MotionCard>
      </div>
    </ProductPageShell>
  );
}
