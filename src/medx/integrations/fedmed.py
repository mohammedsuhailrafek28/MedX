from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
from typing import Any, Mapping


@dataclass(frozen=True)
class FedMedArtifactRef:
    summary_path: Path
    results_path: Path | None = None
    report_path: Path | None = None


@dataclass(frozen=True)
class FedMedBenchmarkMetric:
    name: str
    mean: float | None
    std: float | None = None


@dataclass(frozen=True)
class FedMedBenchmarkSummary:
    artifact_path: Path
    dataset: str | None
    methods: tuple[str, ...]
    metrics: dict[str, FedMedBenchmarkMetric]
    limitations: tuple[str, ...]
    is_clinical_validation: bool = False

    @property
    def disclaimer(self) -> str:
        return "Research benchmark, not clinical validation."


class FedMedIntegration:
    """Placeholder boundary for future FedMed research-engine integration."""

    def latest_evidence(self) -> FedMedArtifactRef | None:
        return None

    def submit_research_job(self, config: Mapping[str, object]) -> str:
        raise NotImplementedError(
            "FedMed job submission is a future integration point, not implemented in MedX."
        )


def load_benchmark_summary(summary_path: Path) -> FedMedBenchmarkSummary:
    """Load exported FedMed summary artifacts without importing FedMed internals."""

    raw = json.loads(summary_path.read_text(encoding="utf-8"))
    aggregate = _find_aggregate(raw)

    metrics = {
        "roc_auc": FedMedBenchmarkMetric(
            "ROC-AUC",
            _metric_value(aggregate, "roc_auc", "mean"),
            _metric_value(aggregate, "roc_auc", "std"),
        ),
        "f1": FedMedBenchmarkMetric(
            "F1",
            _metric_value(aggregate, "f1", "mean"),
            _metric_value(aggregate, "f1", "std"),
        ),
        "epsilon": FedMedBenchmarkMetric(
            "DP epsilon",
            _metric_value(aggregate, "epsilon", "mean"),
            _metric_value(aggregate, "epsilon", "std"),
        ),
    }

    return FedMedBenchmarkSummary(
        artifact_path=summary_path,
        dataset=_string_or_none(raw.get("dataset")),
        methods=tuple(str(method) for method in raw.get("methods", ())),
        metrics=metrics,
        limitations=tuple(str(item) for item in raw.get("limitations", ())),
        is_clinical_validation=bool(raw.get("clinical_validation", False)),
    )


def _find_aggregate(raw: Mapping[str, Any]) -> Mapping[str, Any]:
    for key in ("aggregate", "aggregates", "summary", "mean_std"):
        value = raw.get(key)
        if isinstance(value, Mapping):
            return value
    return raw


def _metric_value(raw: Mapping[str, Any], metric: str, statistic: str) -> float | None:
    value = raw.get(metric)
    if isinstance(value, Mapping):
        candidate = value.get(statistic)
    elif statistic == "mean":
        candidate = value
    else:
        candidate = raw.get(f"{metric}_{statistic}")

    if isinstance(candidate, int | float):
        return float(candidate)
    return None


def _string_or_none(value: object) -> str | None:
    if value is None:
        return None
    return str(value)
