import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  buildMethodSummaries,
  buildArtifactImportStatus,
  buildExecutiveSummary,
  loadArtifactBySlug,
  loadFedMedEvidence,
  parseCsv,
  stripUnsafeMarkdown,
  toChartData
} from "./fedmed-artifacts";
import { filterArtifacts } from "./artifact-filters";

test("parseCsv parses benchmark rows", () => {
  const rows = parseCsv("baseline,seed,status,f1,roc_auc\nfedavg,42,ok,0.1,0.6\nfedprox,42,failed,,");

  assert.equal(rows.length, 2);
  assert.equal(rows[0].baseline, "fedavg");
  assert.equal(rows[0].status, "ok");
  assert.equal(rows[0].roc_auc, "0.6");
  assert.equal(rows[1].baseline, "fedprox");
});

test("buildMethodSummaries reads summary JSON metrics", () => {
  const methods = buildMethodSummaries({
    summary: {
      fedavg: {
        runs: 3,
        f1: { mean: 0.12, std: 0.01 },
        roc_auc: { mean: 0.61, std: 0.02 },
        loss: { mean: 0.2, std: 0.01 },
        epsilon: { mean: null, std: null }
      }
    }
  });

  assert.equal(methods.length, 1);
  assert.equal(methods[0].label, "FedAvg");
  assert.equal(methods[0].f1.mean, 0.12);
  assert.equal(methods[0].rocAuc.std, 0.02);
});

test("loadFedMedEvidence handles missing artifacts gracefully", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "medx-fedmed-missing-"));
  const evidence = loadFedMedEvidence(dir);

  assert.equal(evidence.csvAvailable, false);
  assert.equal(evidence.summaryAvailable, false);
  assert.equal(evidence.completedBenchmarkCount, 0);
  assert.deepEqual(evidence.methods, []);
  assert.ok(evidence.reports.every((report) => !report.available));
});

test("loadFedMedEvidence counts completed benchmarks from imported files", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "medx-fedmed-"));
  writeFileSync(path.join(dir, "chestmnist_large_scale_results.csv"), "baseline,seed,status\nfedavg,42,ok\nfedavg,123,failed\n");
  writeFileSync(
    path.join(dir, "chestmnist_large_scale_summary.json"),
    JSON.stringify({
      baselines: ["fedavg"],
      summary: {
        fedavg: {
          runs: 1,
          f1: { mean: 0.1, std: 0.01 },
          roc_auc: { mean: 0.6, std: 0.02 },
          loss: { mean: 0.2, std: 0.01 },
          epsilon: { mean: null, std: null }
        }
      }
    })
  );

  const evidence = loadFedMedEvidence(dir);

  assert.equal(evidence.completedBenchmarkCount, 1);
  assert.deepEqual(evidence.methodsCompared, ["fedavg"]);
  assert.equal(evidence.methods[0].f1.mean, 0.1);
});

test("toChartData transforms method metrics into chart points", () => {
  const methods = buildMethodSummaries({
    summary: {
      fedprox_dp: {
        runs: 3,
        f1: { mean: 0.01, std: 0.001 },
        roc_auc: { mean: 0.58, std: 0.01 },
        loss: { mean: 0.22, std: 0.01 },
        epsilon: { mean: 4.25, std: 0 }
      }
    }
  });

  const chartData = toChartData(methods);

  assert.equal(chartData.hasMethodMetrics, true);
  assert.equal(chartData.hasPrivacyUtility, true);
  assert.deepEqual(chartData.methods[0], {
    method: "FedProx + DP",
    f1: 0.01,
    rocAuc: 0.58,
    loss: 0.22,
    epsilon: 4.25
  });
});

test("toChartData exposes empty fallback state when chart data is missing", () => {
  const chartData = toChartData([]);

  assert.equal(chartData.hasMethodMetrics, false);
  assert.equal(chartData.hasPrivacyUtility, false);
  assert.deepEqual(chartData.methods, []);
  assert.deepEqual(chartData.privacyUtility, []);
});

test("loadArtifactBySlug loads imported artifact metadata by slug", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "medx-artifact-"));
  writeFileSync(path.join(dir, "METRIC_ANALYSIS.md"), "# Metric Analysis\n\nMeasured values only.");

  const artifact = loadArtifactBySlug("metric-analysis", dir);

  assert.equal(artifact.available, true);
  assert.equal(artifact.title, "Metric analysis");
  assert.equal(artifact.artifactType, "Metric analysis");
  assert.equal(artifact.filename, "METRIC_ANALYSIS.md");
  assert.match(artifact.content, /Measured values only/);
  assert.ok(artifact.lastImported);
});

test("loadArtifactBySlug returns fallback for missing artifacts", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "medx-artifact-missing-"));
  const artifact = loadArtifactBySlug("metric-analysis", dir);

  assert.equal(artifact.available, false);
  assert.equal(artifact.title, "Metric analysis");
  assert.match(artifact.content, /unavailable/);
});

test("stripUnsafeMarkdown removes executable html patterns", () => {
  const sanitized = stripUnsafeMarkdown(
    "# Report\n\n<script>alert('x')</script><a href=\"javascript:alert(1)\" onclick=\"bad()\">bad</a>"
  );

  assert.doesNotMatch(sanitized, /<script/i);
  assert.doesNotMatch(sanitized, /javascript:/i);
  assert.doesNotMatch(sanitized, /onclick/i);
  assert.match(sanitized, /\[removed script\]/);
});

test("filterArtifacts searches title and content", () => {
  const artifacts = [
    {
      key: "metric",
      slug: "metric-analysis",
      title: "Metric analysis",
      filename: "METRIC_ANALYSIS.md",
      artifactType: "Metric analysis",
      available: true,
      excerpt: "Threshold evidence",
      content: "F1 is threshold sensitive",
      lastImported: "2026-06-06T00:00:00.000Z",
      claimStatus: "Research artifact only"
    }
  ];

  assert.equal(filterArtifacts(artifacts, { query: "threshold" }).length, 1);
  assert.equal(filterArtifacts(artifacts, { query: "missing phrase" }).length, 0);
});

test("filterArtifacts filters by type claim and availability", () => {
  const artifacts = [
    {
      key: "metric",
      slug: "metric-analysis",
      title: "Metric analysis",
      filename: "METRIC_ANALYSIS.md",
      artifactType: "Metric analysis",
      available: true,
      excerpt: "",
      content: "",
      lastImported: "2026-06-06T00:00:00.000Z",
      claimStatus: "Research artifact only"
    },
    {
      key: "missing",
      slug: "missing",
      title: "Missing",
      filename: "missing.md",
      artifactType: "Unavailable",
      available: false,
      excerpt: "",
      content: "",
      lastImported: null,
      claimStatus: "Unavailable artifact; no claim can be made."
    }
  ];

  assert.equal(filterArtifacts(artifacts, { artifactType: "Metric analysis" }).length, 1);
  assert.equal(filterArtifacts(artifacts, { claimStatus: "research" }).length, 1);
  assert.equal(filterArtifacts(artifacts, { availability: "missing" }).length, 1);
});

test("buildExecutiveSummary returns unavailable fallback without benchmark runs", () => {
  const summary = buildExecutiveSummary({
    completedBenchmarkCount: 0,
    totalBenchmarkRuns: 0,
    dataset: "Unavailable",
    methods: [],
    failureCount: 0
  });

  assert.equal(summary.benchmarkCompletion, "Unavailable");
  assert.equal(summary.dpEpsilon, "Unavailable");
  assert.match(summary.readinessStatus, /not production/);
});

test("buildArtifactImportStatus reports ready partial and missing states", () => {
  const ready = buildArtifactImportStatus({
    csvAvailable: true,
    summaryAvailable: true,
    reports: [{ filename: "REPORT.md", available: true, lastImported: "2026-06-06T00:00:00.000Z" }]
  });
  const partial = buildArtifactImportStatus({
    csvAvailable: true,
    summaryAvailable: false,
    reports: [{ filename: "REPORT.md", available: false, lastImported: null }]
  });
  const missing = buildArtifactImportStatus({
    csvAvailable: false,
    summaryAvailable: false,
    reports: []
  });

  assert.equal(ready.importStatus, "Ready");
  assert.equal(ready.filesAvailable, 3);
  assert.equal(partial.importStatus, "Partial");
  assert.ok(partial.missingArtifacts.includes("chestmnist_large_scale_summary.json"));
  assert.equal(missing.importStatus, "Missing");
});
