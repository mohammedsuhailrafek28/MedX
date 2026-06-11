import csv
import io
import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any


METRIC_NAMES = ["accuracy", "precision", "recall", "f1", "roc_auc", "roc-auc", "loss", "epsilon", "threshold"]


@dataclass
class ParsedArtifactSignals:
    metrics: dict[str, list[float]] = field(default_factory=dict)
    seeds: list[int] = field(default_factory=list)
    failures: list[str] = field(default_factory=list)
    dataset_signals: list[str] = field(default_factory=list)
    benchmark_detected: bool = False
    privacy_signals: list[str] = field(default_factory=list)
    explainability_signals: list[str] = field(default_factory=list)
    calibration_signals: list[str] = field(default_factory=list)
    limitation_signals: list[str] = field(default_factory=list)
    readiness_signals: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def parse_artifact_text(content: str, filename: str = "artifact.txt") -> ParsedArtifactSignals:
    if not content.strip():
        raise ValueError("Cannot parse an empty artifact.")

    suffix = Path(filename).suffix.lower()
    signals = ParsedArtifactSignals()
    text = content.lower()

    if suffix == ".json":
        _parse_json(content, signals)
    elif suffix == ".csv":
        _parse_csv(content, signals)

    _parse_free_text(content, signals)
    return signals


def _parse_json(content: str, signals: ParsedArtifactSignals) -> None:
    try:
        payload = json.loads(content)
    except json.JSONDecodeError:
        signals.failures.append("Malformed JSON content")
        return

    flattened = _flatten_json(payload)
    for key, value in flattened.items():
        normalized = _normalize_metric_name(key)
        if normalized and isinstance(value, (int, float)):
            signals.metrics.setdefault(normalized, []).append(float(value))
        if key.lower() == "seed" and isinstance(value, int):
            signals.seeds.append(value)


def _parse_csv(content: str, signals: ParsedArtifactSignals) -> None:
    try:
        reader = csv.DictReader(io.StringIO(content))
        for row in reader:
            for key, value in row.items():
                normalized = _normalize_metric_name(key or "")
                if normalized:
                    parsed = _to_float(value)
                    if parsed is not None:
                        signals.metrics.setdefault(normalized, []).append(parsed)
                if (key or "").lower() == "seed":
                    seed = _to_int(value)
                    if seed is not None:
                        signals.seeds.append(seed)
                if "failure" in (key or "").lower() and value:
                    signals.failures.append(str(value))
    except csv.Error as exc:
        signals.failures.append(f"Malformed CSV content: {exc}")


def _parse_free_text(content: str, signals: ParsedArtifactSignals) -> None:
    text = content.lower()
    metric_patterns = {
        "accuracy": r"accuracy[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "precision": r"precision[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "recall": r"recall[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "f1": r"\bf1\b[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "roc_auc": r"roc[- ]?auc[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "loss": r"loss[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "epsilon": r"(?:epsilon|ε)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
        "threshold": r"threshold[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)",
    }
    for metric, pattern in metric_patterns.items():
        for match in re.finditer(pattern, text):
            signals.metrics.setdefault(metric, []).append(float(match.group(1)))

    for seed in re.findall(r"\bseed(?:s)?[^0-9]{0,20}([0-9]{1,6})\b", text):
        signals.seeds.append(int(seed))
    for seed in re.findall(r"\b(42|123|2026)\b", text):
        signals.seeds.append(int(seed))

    if "chestmnist" in text:
        signals.dataset_signals.append("ChestMNIST")
    if "benchmark" in text:
        signals.benchmark_detected = True
    if "failure" in text or "failed" in text:
        if "zero failures" in text or "0 failures" in text:
            pass
        else:
            signals.failures.append("Failure language detected")

    _append_if(text, signals.privacy_signals, "Differential Privacy", "differential privacy")
    _append_if(text, signals.privacy_signals, "privacy budget", "privacy budget")
    _append_if(text, signals.privacy_signals, "epsilon", "epsilon", "ε")
    _append_if(text, signals.privacy_signals, "federated learning", "federated learning")
    _append_if(text, signals.privacy_signals, "no raw data movement", "no raw data movement", "raw data movement: none")
    _append_if(text, signals.privacy_signals, "patient data remains local", "patient data remains", "data remains inside")

    _append_if(text, signals.explainability_signals, "Grad-CAM", "grad-cam", "grad cam")
    _append_if(text, signals.explainability_signals, "SHAP", "shap")
    _append_if(text, signals.explainability_signals, "heatmap", "heatmap")
    _append_if(text, signals.explainability_signals, "explainability", "explainability", "explainable")

    _append_if(text, signals.calibration_signals, "calibration", "calibration")
    _append_if(text, signals.calibration_signals, "threshold analysis", "threshold analysis", "threshold-vs-f1")
    _append_if(text, signals.calibration_signals, "calibration limitations", "calibration limitations", "not yet measured")

    _append_if(text, signals.readiness_signals, "not clinical validation", "not clinical validation", "clinical validation is not complete")
    _append_if(text, signals.readiness_signals, "not diagnostic software", "not diagnostic software")
    _append_if(text, signals.readiness_signals, "not HIPAA/GDPR certified", "not hipaa", "not gdpr", "not hipaa/gdpr")
    _append_if(text, signals.readiness_signals, "gap analysis", "gap analysis")
    _append_if(text, signals.readiness_signals, "deployment not ready", "deployment not ready", "not ready for deployment")

    if "limitation" in text or "gap" in text or "unavailable" in text:
        signals.limitation_signals.append("Limitations or gaps documented")

    signals.seeds = sorted(set(signals.seeds))
    for key, values in list(signals.metrics.items()):
        signals.metrics[key] = values[:20]


def _normalize_metric_name(name: str) -> str | None:
    normalized = name.strip().lower().replace("-", "_").replace(" ", "_")
    if normalized in {"roc_auc", "auc"}:
        return "roc_auc"
    if normalized in {"f1", "f1_score", "macro_f1", "micro_f1"}:
        return "f1"
    if normalized in METRIC_NAMES:
        return normalized
    return None


def _flatten_json(value: Any, prefix: str = "") -> dict[str, Any]:
    output: dict[str, Any] = {}
    if isinstance(value, dict):
        for key, child in value.items():
            child_prefix = f"{prefix}.{key}" if prefix else str(key)
            output.update(_flatten_json(child, child_prefix))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            output.update(_flatten_json(child, f"{prefix}.{index}"))
    else:
        output[prefix] = value
    return output


def _append_if(text: str, target: list[str], label: str, *needles: str) -> None:
    if any(needle in text for needle in needles) and label not in target:
        target.append(label)


def _to_float(value: object) -> float | None:
    try:
        return float(str(value).strip())
    except (TypeError, ValueError):
        return None


def _to_int(value: object) -> int | None:
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return None
