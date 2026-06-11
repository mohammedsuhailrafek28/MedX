import Link from "next/link";
import { Badge } from "@/components/Badge";
import { ProductPageShell } from "@/components/ProductPageShell";

const researchLinks = [
  {
    href: "/evidence/analyze",
    title: "Evidence artifact analyzer",
    description: "Upload or select an evidence report, parse real content, generate an evidence review, and create an action plan."
  },
  {
    href: "/research/workspace",
    title: "Experiment workspace",
    description: "Completed experiments, benchmark summary, evidence reports, and research limitations."
  },
  {
    href: "/dashboard/fedmed",
    title: "FedMed benchmark viewer",
    description: "Charts, method comparisons, benchmark completion, privacy-utility tradeoff, and decision threshold warnings."
  },
  {
    href: "/dashboard/artifacts",
    title: "Research report explorer",
    description: "Benchmark report, metric analysis, decision threshold analysis, and healthcare readiness gap analysis."
  },
  {
    href: "/dashboard/artifacts/calibration-analysis",
    title: "Decision threshold analysis",
    description: "Thresholding and prediction-report limitations for future decision threshold evidence."
  },
  {
    href: "/dashboard/artifacts/healthcare-readiness-gap-analysis",
    title: "Healthcare readiness gap analysis",
    description: "HIPAA, GDPR, clinical validation, audit trail, and patient-safety gaps."
  }
];

export default function ResearchHubPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Research Hub</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        The full FedMed evidence portal, preserved for technical review.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        The Research Hub is for ML engineers, researchers, and professors who want to inspect the science behind
        MedX.
      </p>
      <div className="mt-8 surface-soft p-6">
        <Badge tone="mint">Powered by FedMed</Badge>
        <h2 className="mt-4 text-3xl font-black">FedMed is the research engine behind MedX.</h2>
        <p className="mt-4 max-w-4xl leading-7 text-white/70">
          FedMed provides federated learning, differential privacy, explainability, benchmarking, and reproducibility.
          MedX turns those exported artifacts into an evidence-led healthcare AI product platform.
        </p>
      </div>

      <div className="mt-10 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        {researchLinks.map((link) => (
          <div
            key={link.href}
            className="grid gap-4 border-b border-white/10 p-5 last:border-b-0 md:grid-cols-[0.36fr_1fr_auto] md:items-center md:p-6"
          >
            <div>
              <Badge tone="blue">Research evidence</Badge>
              <h2 className="mt-3 text-2xl font-black">{link.title}</h2>
            </div>
            <p className="leading-7 text-white/68">{link.description}</p>
            <Link href={link.href} className="inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night">
              Open
            </Link>
          </div>
        ))}
      </div>
    </ProductPageShell>
  );
}
