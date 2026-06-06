import { copyFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const fedMedRepo = process.env.FEDMED_REPO_PATH ?? "C:\\Users\\Hail\\Downloads\\medX";
const destination = path.join(process.cwd(), "data", "fedmed");

const artifacts = [
  ["results/chestmnist_large_scale_results.csv", "chestmnist_large_scale_results.csv"],
  ["results/chestmnist_large_scale_summary.json", "chestmnist_large_scale_summary.json"],
  ["docs/CHESTMNIST_BENCHMARK_REPORT.md", "CHESTMNIST_BENCHMARK_REPORT.md"],
  ["docs/METRIC_ANALYSIS.md", "METRIC_ANALYSIS.md"],
  ["docs/CALIBRATION_ANALYSIS.md", "CALIBRATION_ANALYSIS.md"],
  ["docs/HEALTHCARE_READINESS_GAP_ANALYSIS.md", "HEALTHCARE_READINESS_GAP_ANALYSIS.md"]
];

mkdirSync(destination, { recursive: true });

const imported = [];
const missing = [];

for (const [sourceRelative, targetName] of artifacts) {
  const source = path.join(fedMedRepo, sourceRelative);
  const target = path.join(destination, targetName);

  if (existsSync(source)) {
    copyFileSync(source, target);
    imported.push(targetName);
  } else {
    missing.push(sourceRelative);
  }
}

console.log(`Imported ${imported.length} FedMed artifacts into ${destination}`);
for (const artifact of imported) {
  console.log(`- ${artifact}`);
}

if (missing.length) {
  console.log("Missing optional artifacts:");
  for (const artifact of missing) {
    console.log(`- ${artifact}`);
  }
}
