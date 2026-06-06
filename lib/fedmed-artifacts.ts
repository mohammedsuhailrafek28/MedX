import { existsSync, readFileSync, statSync } from "fs";
import path from "path";

export type CsvRow = Record<string, string>;

export type MetricStats = {
  mean: number | null;
  std: number | null;
};

export type MethodSummary = {
  key: string;
  label: string;
  runs: number;
  f1: MetricStats;
  rocAuc: MetricStats;
  loss: MetricStats;
  epsilon: MetricStats;
};

export type ImportedReport = {
  key: string;
  slug: string;
  title: string;
  filename: string;
  artifactType: string;
  available: boolean;
  excerpt: string;
  content: string;
  lastImported: string | null;
  claimStatus: string;
};

export type FedMedEvidence = {
  dataDir: string;
  csvAvailable: boolean;
  summaryAvailable: boolean;
  completedBenchmarkCount: number;
  totalBenchmarkRuns: number;
  failureCount: number;
  seeds: number[];
  dataset: string;
  isSynthetic: boolean;
  methodsCompared: string[];
  methods: MethodSummary[];
  charts: FedMedChartData;
  fedAvgVsFedProx: string;
  dpPrivacyUtilityTradeoff: string;
  limitations: string[];
  calibrationWarning: string;
  reports: ImportedReport[];
  executiveSummary: ExecutiveEvidenceSummary;
  importStatus: ArtifactImportStatus;
};

export type ArtifactImportStatus = {
  source: "FedMed";
  lastImport: string | null;
  filesAvailable: number;
  filesExpected: number;
  missingArtifacts: string[];
  staleDataWarning: string;
  missingArtifactWarning: string;
  importStatus: "Ready" | "Partial" | "Missing";
};

export type ExecutiveEvidenceSummary = {
  benchmarkCompletion: string;
  testsPassed: string;
  dataset: string;
  dpEpsilon: string;
  strongestLimitation: string;
  readinessStatus: string;
};


export type MethodChartPoint = {
  method: string;
  f1: number | null;
  rocAuc: number | null;
  loss: number | null;
  epsilon: number | null;
};

export type PrivacyUtilityPoint = {
  method: string;
  rocAuc: number | null;
  epsilon: number | null;
  f1: number | null;
};

export type FedMedChartData = {
  methods: MethodChartPoint[];
  privacyUtility: PrivacyUtilityPoint[];
  hasMethodMetrics: boolean;
  hasPrivacyUtility: boolean;
};

type SummaryJson = {
  seeds?: number[];
  config?: {
    dataset?: string;
  };
  baselines?: string[];
  summary?: Record<
    string,
    {
      runs?: number;
      f1?: MetricStats;
      roc_auc?: MetricStats;
      loss?: MetricStats;
      epsilon?: MetricStats;
    }
  >;
  fedavg_vs_fedprox_statistical_comparison?: {
    mean_difference?: number | null;
    p_value?: number | null;
    t_statistic?: number | null;
  };
  dp_measurable_degradation?: {
    f1_delta_dp_minus_non_dp?: number | null;
    roc_auc_delta_dp_minus_non_dp?: number | null;
  };
};

const DEFAULT_DATA_DIR = path.join(process.cwd(), "data", "fedmed");

const REPORTS = [
  {
    key: "benchmark",
    slug: "chestmnist-benchmark-report",
    title: "ChestMNIST benchmark report",
    filename: "CHESTMNIST_BENCHMARK_REPORT.md",
    artifactType: "Benchmark report"
  },
  {
    key: "metric",
    slug: "metric-analysis",
    title: "Metric analysis",
    filename: "METRIC_ANALYSIS.md",
    artifactType: "Metric analysis"
  },
  {
    key: "calibration",
    slug: "calibration-analysis",
    title: "Calibration analysis",
    filename: "CALIBRATION_ANALYSIS.md",
    artifactType: "Calibration analysis"
  },
  {
    key: "healthcare_gap",
    slug: "healthcare-readiness-gap-analysis",
    title: "Healthcare readiness gap analysis",
    filename: "HEALTHCARE_READINESS_GAP_ANALYSIS.md",
    artifactType: "Healthcare readiness analysis"
  }
];

export function loadFedMedEvidence(dataDir = DEFAULT_DATA_DIR): FedMedEvidence {
  const csvPath = path.join(dataDir, "chestmnist_large_scale_results.csv");
  const summaryPath = path.join(dataDir, "chestmnist_large_scale_summary.json");
  const csvRows = existsSync(csvPath) ? parseCsv(readFileSync(csvPath, "utf-8")) : [];
  const summary = existsSync(summaryPath)
    ? (JSON.parse(readFileSync(summaryPath, "utf-8")) as SummaryJson)
    : undefined;

  const methods = buildMethodSummaries(summary);
  const completedBenchmarkCount = csvRows.filter((row) => row.status === "ok").length;
  const failureCount = csvRows.filter((row) => row.status && row.status !== "ok").length;

  const reports = loadReports(dataDir);
  const importStatus = buildArtifactImportStatus({
    csvAvailable: existsSync(csvPath),
    summaryAvailable: Boolean(summary),
    csvPath,
    summaryPath,
    reports
  });

  return {
    dataDir,
    csvAvailable: existsSync(csvPath),
    summaryAvailable: Boolean(summary),
    completedBenchmarkCount,
    totalBenchmarkRuns: csvRows.length,
    failureCount,
    seeds: summary?.seeds ?? uniqueNumbers(csvRows.map((row) => Number(row.seed)).filter(Number.isFinite)),
    dataset: summary?.config?.dataset ?? "Unavailable",
    isSynthetic: false,
    methodsCompared: summary?.baselines ?? methods.map((method) => method.key),
    methods,
    charts: toChartData(methods),
    fedAvgVsFedProx: summarizeFedAvgVsFedProx(summary),
    dpPrivacyUtilityTradeoff: summarizeDpTradeoff(summary),
    limitations: [
      "Research benchmark only.",
      "Not clinical validation.",
      "Not diagnostic software.",
      "Not HIPAA/GDPR compliant.",
      "F1 is threshold-sensitive and calibration evidence remains limited to available artifacts."
    ],
    calibrationWarning:
      "FedMed metric analysis indicates thresholding and calibration should be interpreted carefully; benchmark F1 is not a clinical performance claim.",
    reports,
    executiveSummary: buildExecutiveSummary({
      completedBenchmarkCount,
      totalBenchmarkRuns: csvRows.length,
      dataset: summary?.config?.dataset ?? "Unavailable",
      methods,
      failureCount
    }),
    importStatus
  };
}

export function buildArtifactImportStatus(input: {
  csvAvailable: boolean;
  summaryAvailable: boolean;
  csvPath?: string;
  summaryPath?: string;
  reports: Pick<ImportedReport, "filename" | "available" | "lastImported">[];
}): ArtifactImportStatus {
  const coreFiles = [
    { filename: "chestmnist_large_scale_results.csv", available: input.csvAvailable, lastImported: readOptionalDate(input.csvPath) },
    { filename: "chestmnist_large_scale_summary.json", available: input.summaryAvailable, lastImported: readOptionalDate(input.summaryPath) }
  ];
  const files = [...coreFiles, ...input.reports];
  const availableFiles = files.filter((file) => file.available);
  const missingArtifacts = files.filter((file) => !file.available).map((file) => file.filename);
  const latestImport = availableFiles
    .map((file) => file.lastImported)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1) ?? null;

  return {
    source: "FedMed",
    lastImport: latestImport,
    filesAvailable: availableFiles.length,
    filesExpected: files.length,
    missingArtifacts,
    staleDataWarning: latestImport
      ? "Demo import status only; verify freshness before presentation or research use."
      : "No imported timestamp available.",
    missingArtifactWarning:
      missingArtifacts.length > 0
        ? "Some FedMed artifacts are missing. MedX does not estimate missing evidence."
        : "No missing artifact warning.",
    importStatus: availableFiles.length === 0 ? "Missing" : missingArtifacts.length > 0 ? "Partial" : "Ready"
  };
}

export function buildExecutiveSummary(input: {
  completedBenchmarkCount: number;
  totalBenchmarkRuns: number;
  dataset: string;
  methods: MethodSummary[];
  failureCount: number;
}): ExecutiveEvidenceSummary {
  const dpMethod = input.methods.find((method) => method.epsilon.mean !== null);

  return {
    benchmarkCompletion:
      input.totalBenchmarkRuns > 0 ? `${input.completedBenchmarkCount}/${input.totalBenchmarkRuns}` : "Unavailable",
    testsPassed: input.failureCount === 0 && input.totalBenchmarkRuns > 0 ? "No benchmark failures" : `${input.failureCount} failures`,
    dataset: input.dataset === "Unavailable" ? "Unavailable" : `${input.dataset} real dataset`,
    dpEpsilon: dpMethod?.epsilon.mean === null || dpMethod?.epsilon.mean === undefined ? "Unavailable" : dpMethod.epsilon.mean.toFixed(4),
    strongestLimitation: "F1 is near zero at threshold 0.5; calibration was not measured for this completed run.",
    readinessStatus: "Research evidence strong enough for product storytelling; not production or clinical readiness."
  };
}


export function listArtifactDefinitions() {
  return REPORTS.map((report) => ({ ...report }));
}

export function loadArtifactBySlug(slug: string, dataDir = DEFAULT_DATA_DIR): ImportedReport {
  const report = REPORTS.find((candidate) => candidate.slug === slug);
  if (!report) {
    return missingReport(slug);
  }

  const reportPath = path.join(dataDir, report.filename);
  const available = existsSync(reportPath);
  const content = available ? readFileSync(reportPath, "utf-8") : "";

  return {
    ...report,
    available,
    excerpt: available ? excerptMarkdown(content) : "Artifact not imported yet.",
    content: available ? stripUnsafeMarkdown(content) : missingArtifactMarkdown(report.title),
    lastImported: available ? readImportedDate(reportPath) : null,
    claimStatus: "Research artifact only; not clinical validation, diagnostic software, or compliance certification."
  };
}

export function parseCsv(content: string): CsvRow[] {
  const lines = content.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) {
    return [];
  }

  const headers = splitCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
  });
}

export function buildMethodSummaries(summary?: SummaryJson): MethodSummary[] {
  if (!summary?.summary) {
    return [];
  }

  return Object.entries(summary.summary).map(([key, value]) => ({
    key,
    label: labelMethod(key),
    runs: value.runs ?? 0,
    f1: normalizeMetric(value.f1),
    rocAuc: normalizeMetric(value.roc_auc),
    loss: normalizeMetric(value.loss),
    epsilon: normalizeMetric(value.epsilon)
  }));
}

export function toChartData(methods: MethodSummary[]): FedMedChartData {
  const points = methods.map((method) => ({
    method: method.label,
    f1: method.f1.mean,
    rocAuc: method.rocAuc.mean,
    loss: method.loss.mean,
    epsilon: method.epsilon.mean
  }));
  const privacyUtility = points.filter((point) => point.epsilon !== null);

  return {
    methods: points,
    privacyUtility,
    hasMethodMetrics: points.some((point) => point.f1 !== null || point.rocAuc !== null || point.loss !== null),
    hasPrivacyUtility: privacyUtility.some((point) => point.rocAuc !== null && point.epsilon !== null)
  };
}

function loadReports(dataDir: string): ImportedReport[] {
  return REPORTS.map((report) => loadArtifactBySlug(report.slug, dataDir));
}

function summarizeFedAvgVsFedProx(summary?: SummaryJson): string {
  const comparison = summary?.fedavg_vs_fedprox_statistical_comparison;
  if (!comparison) {
    return "FedAvg vs FedProx comparison unavailable in imported summary.";
  }

  return `F1 mean difference FedProx minus FedAvg: ${formatNumber(comparison.mean_difference)}; t-statistic: ${formatNumber(
    comparison.t_statistic
  )}; p-value: ${formatNumber(comparison.p_value)}.`;
}

function summarizeDpTradeoff(summary?: SummaryJson): string {
  const tradeoff = summary?.dp_measurable_degradation;
  if (!tradeoff) {
    return "DP privacy-utility tradeoff unavailable in imported summary.";
  }

  return `DP delta vs non-DP: F1 ${formatSigned(tradeoff.f1_delta_dp_minus_non_dp)}, ROC-AUC ${formatSigned(
    tradeoff.roc_auc_delta_dp_minus_non_dp
  )}.`;
}

function normalizeMetric(metric?: MetricStats): MetricStats {
  return {
    mean: metric?.mean ?? null,
    std: metric?.std ?? null
  };
}

export function formatMetric(metric: MetricStats, digits = 4): string {
  if (metric.mean === null) {
    return "Unavailable";
  }
  const mean = metric.mean.toFixed(digits);
  const std = metric.std === null ? "std unavailable" : `+/- ${metric.std.toFixed(digits)}`;
  return `${mean} ${std}`;
}

function formatSigned(value?: number | null): string {
  if (value === null || value === undefined) {
    return "unavailable";
  }
  return `${value >= 0 ? "+" : ""}${value.toFixed(4)}`;
}

function formatNumber(value?: number | null): string {
  if (value === null || value === undefined) {
    return "unavailable";
  }
  return value.toFixed(4);
}

function labelMethod(key: string): string {
  const labels: Record<string, string> = {
    centralized: "Centralized",
    fedavg: "FedAvg",
    fedprox: "FedProx",
    fedprox_dp: "FedProx + DP"
  };
  return labels[key] ?? key;
}

function uniqueNumbers(values: number[]): number[] {
  return Array.from(new Set(values)).sort((first, second) => first - second);
}

function splitCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  values.push(current);
  return values;
}

function excerptMarkdown(content: string): string {
  const text = content
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, "").trim())
    .filter((line) => line && !line.startsWith("|"))
    .join(" ");

  return text.length > 220 ? `${text.slice(0, 217)}...` : text;
}

export function stripUnsafeMarkdown(content: string): string {
  return content
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "[removed script]")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "[removed iframe]")
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript:/gi, "");
}

function readImportedDate(reportPath: string): string | null {
  try {
    return statSync(reportPath).mtime.toISOString();
  } catch {
    return null;
  }
}

function readOptionalDate(reportPath?: string): string | null {
  if (!reportPath || !existsSync(reportPath)) {
    return null;
  }
  return readImportedDate(reportPath);
}

function missingReport(slug: string): ImportedReport {
  return {
    key: "missing",
    slug,
    title: "Missing artifact",
    filename: `${slug}.md`,
    artifactType: "Unavailable",
    available: false,
    excerpt: "Artifact not imported yet.",
    content: missingArtifactMarkdown("Missing artifact"),
    lastImported: null,
    claimStatus: "Unavailable artifact; no claim can be made."
  };
}

function missingArtifactMarkdown(title: string): string {
  return `# ${title}\n\nThis artifact is unavailable in data/fedmed. MedX does not estimate or fabricate missing evidence.`;
}
