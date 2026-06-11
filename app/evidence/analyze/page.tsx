import fs from "node:fs";
import path from "node:path";
import { Badge } from "@/components/Badge";
import { EvidenceAnalyzerClient, type SampleArtifact } from "@/components/EvidenceAnalyzerClient";
import { ProductPageShell } from "@/components/ProductPageShell";

const sampleTitles: Record<string, string> = {
  "chestmnist_benchmark_report.md": "ChestMNIST benchmark report",
  "calibration_analysis.md": "Calibration analysis",
  "metric_analysis.md": "Metric analysis",
  "healthcare_gap_analysis.md": "Healthcare readiness gap analysis"
};

export default function EvidenceAnalyzePage() {
  const samples = loadSampleArtifacts();

  return (
    <ProductPageShell>
      <p className="eyebrow">Evidence Processing</p>
      <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
        Analyze real evidence artifacts into deterministic reviews and action plans.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        Upload or select a research artifact. MedX parses actual text content, detects evidence signals, generates a
        bounded evidence review, and creates explainable next actions. No LLMs, no APIs, and no clinical claims.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Badge tone="mint">Real parser</Badge>
        <Badge tone="blue">Deterministic review</Badge>
        <Badge tone="amber">Human review required</Badge>
        <Badge tone="rose">Not clinical validation</Badge>
      </div>
      <EvidenceAnalyzerClient samples={samples} />
    </ProductPageShell>
  );
}

function loadSampleArtifacts(): SampleArtifact[] {
  const directory = path.join(process.cwd(), "data", "sample-artifacts");
  return Object.keys(sampleTitles).map((filename) => ({
    filename,
    title: sampleTitles[filename],
    content: fs.readFileSync(path.join(directory, filename), "utf-8")
  }));
}
