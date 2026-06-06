import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { FedMedCharts } from "@/components/FedMedCharts";
import { MotionCard } from "@/components/MotionCard";
import { PageHeader } from "@/components/PageHeader";
import { formatMetric, loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default function FedMedPage() {
  const evidence = loadFedMedEvidence();

  return (
    <>
      <PageHeader
        eyebrow="FedMed results viewer"
        title="Research benchmark evidence from the FedMed engine."
        description="MedX reads locally imported FedMed CSV, JSON, and Markdown artifacts from data/fedmed."
        badge="Research benchmark only"
      />
      <div className="mb-6 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <MotionCard>
          <p className="text-sm text-white/60">Completed benchmark runs</p>
          <p className="mt-3 text-4xl font-black">
            {evidence.completedBenchmarkCount}/{evidence.totalBenchmarkRuns}
          </p>
          <p className="mt-3 text-sm text-white/65">Counted from imported CSV rows with status `ok`.</p>
        </MotionCard>
        <MotionCard>
          <p className="text-sm text-white/60">Seeds</p>
          <p className="mt-3 text-2xl font-black">{evidence.seeds.length}</p>
          <p className="mt-3 text-sm text-white/65">{evidence.seeds.join(", ") || "Unavailable"}</p>
        </MotionCard>
        <MotionCard>
          <p className="text-sm text-white/60">Failures</p>
          <p className="mt-3 text-2xl font-black">{evidence.failureCount}</p>
          <p className="mt-3 text-sm text-white/65">From the imported benchmark CSV status column.</p>
        </MotionCard>
        <MotionCard>
          <p className="text-sm text-white/60">Dataset</p>
          <p className="mt-3 text-2xl font-black">{evidence.dataset}</p>
          <p className="mt-3 text-sm text-white/65">{evidence.isSynthetic ? "Synthetic data" : "Real dataset, not synthetic."}</p>
        </MotionCard>
      </div>
      <div className="mb-6 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card>
          <h2 className="text-2xl font-black">Benchmark evidence summary</h2>
          <ul className="mt-4 space-y-2 text-sm leading-6 text-white/70">
            <li>- {evidence.completedBenchmarkCount}/{evidence.totalBenchmarkRuns} completed runs.</li>
            <li>- {evidence.seeds.length} seeds: {evidence.seeds.join(", ")}.</li>
            <li>- {evidence.failureCount} failures.</li>
            <li>- Dataset: {evidence.dataset}; not synthetic.</li>
          </ul>
        </Card>
        <Card>
          <Badge tone="rose">Calibration warning</Badge>
          <h2 className="mt-4 text-2xl font-black">Calibration is not yet measured for the completed benchmark.</h2>
          <p className="mt-3 leading-7 text-white/70">
            The completed large-scale run did not persist logits/probabilities, so calibration curves and
            threshold search are unavailable for those measured results. Future FedMed runs now support
            `--save-predictions` to persist prediction artifacts for calibration analysis.
          </p>
        </Card>
      </div>
      <FedMedCharts charts={evidence.charts} />
      <Card className="mt-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-black">Measured method summary</h2>
            <p className="mt-2 text-white/65">Loaded from `chestmnist_large_scale_summary.json`.</p>
          </div>
          <Badge tone="blue">FedMed = research engine</Badge>
        </div>
        <div className="mt-6 overflow-hidden rounded-lg border border-white/10">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="bg-white/5 text-white/50">
              <tr>
                <th className="p-4">Method</th>
                <th className="p-4">Runs</th>
                <th className="p-4">F1 mean/std</th>
                <th className="p-4">ROC-AUC mean/std</th>
                <th className="p-4">DP epsilon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-white/70">
              {evidence.methods.length ? (
                evidence.methods.map((method) => (
                  <tr key={method.key}>
                    <td className="p-4 font-semibold text-white">{method.label}</td>
                    <td className="p-4">{method.runs}</td>
                    <td className="p-4">{formatMetric(method.f1)}</td>
                    <td className="p-4">{formatMetric(method.rocAuc)}</td>
                    <td className="p-4">{formatMetric(method.epsilon)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="p-4" colSpan={5}>
                    FedMed summary artifact is missing or unreadable.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Card>
          <Badge tone="mint">FedAvg vs FedProx</Badge>
          <p className="mt-4 text-lg leading-8 text-white/75">{evidence.fedAvgVsFedProx}</p>
        </Card>
        <Card>
          <Badge tone="amber">DP privacy-utility tradeoff</Badge>
          <p className="mt-4 text-lg leading-8 text-white/75">{evidence.dpPrivacyUtilityTradeoff}</p>
        </Card>
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card>
          <Badge tone="blue">Interpretation</Badge>
          <div className="mt-4 grid gap-3 text-sm leading-6 text-white/70">
            <p><strong className="text-white">Why centralized performs better:</strong> it trains with direct access to the full centralized training set, while FL splits learning across client partitions.</p>
            <p><strong className="text-white">Why FedAvg/FedProx are close:</strong> the measured F1 difference was 0.0 across paired seeds, so FedProx did not produce a measurable F1 gain in this run.</p>
            <p><strong className="text-white">Why DP drops ROC-AUC:</strong> DP noise perturbs updates; the imported summary measured a negative ROC-AUC delta for DP.</p>
            <p><strong className="text-white">Why F1 is near zero:</strong> the benchmark is multi-label and threshold-sensitive under heavy class imbalance.</p>
            <p><strong className="text-white">Why threshold 0.5 is likely too strict:</strong> prior metric analysis flagged thresholding as a likely reason F1 collapses despite nonzero ROC-AUC.</p>
          </div>
        </Card>
        <Card>
          <Badge tone="rose">Limitations</Badge>
          <ul className="mt-4 space-y-2 text-sm leading-6 text-white/70">
            {evidence.limitations.map((limitation) => (
              <li key={limitation}>- {limitation}</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
