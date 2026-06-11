from dataclasses import asdict, dataclass

from backend.app.services.artifact_parser import ParsedArtifactSignals


@dataclass
class EvidenceReviewDecision:
    evidence_strength: str
    privacy_status: str
    explainability_status: str
    calibration_status: str
    clinical_validation_status: str
    deployment_readiness: str
    recommendation: str
    confidence: int

    def to_dict(self) -> dict[str, object]:
        return asdict(self)


def analyze_evidence(signals: ParsedArtifactSignals) -> EvidenceReviewDecision:
    metric_count = sum(len(values) for values in signals.metrics.values())
    has_core_metrics = any(metric in signals.metrics for metric in ["f1", "roc_auc", "accuracy", "precision", "recall", "loss"])
    has_zero_failures = not signals.failures
    has_multiple_seeds = len(signals.seeds) >= 3

    if signals.benchmark_detected and has_core_metrics and has_multiple_seeds and has_zero_failures:
        evidence_strength = "Strong"
    elif has_core_metrics or metric_count > 0:
        evidence_strength = "Moderate"
    else:
        evidence_strength = "Weak"

    privacy_status = "Missing"
    if any(signal in signals.privacy_signals for signal in ["Differential Privacy", "epsilon", "federated learning"]):
        privacy_status = "Protected"
    elif signals.privacy_signals:
        privacy_status = "Partial"

    if any(signal in signals.explainability_signals for signal in ["Grad-CAM", "SHAP"]):
        explainability_status = "Available"
    elif any("planned" in signal.lower() for signal in signals.explainability_signals):
        explainability_status = "Planned"
    elif signals.explainability_signals:
        explainability_status = "Available"
    else:
        explainability_status = "Missing"

    if "threshold analysis" in signals.calibration_signals and "calibration limitations" not in signals.calibration_signals:
        calibration_status = "Complete"
    elif signals.calibration_signals:
        calibration_status = "Incomplete"
    else:
        calibration_status = "Missing"

    clinical_validation_status = "Not Established" if signals.readiness_signals else "Unknown"
    deployment_readiness = "Research Only"
    if evidence_strength == "Strong" and clinical_validation_status == "Unknown":
        deployment_readiness = "Review Required"

    confidence = 60
    if evidence_strength == "Strong":
        confidence += 12
    elif evidence_strength == "Moderate":
        confidence += 6
    if privacy_status == "Protected":
        confidence += 6
    elif privacy_status == "Partial":
        confidence += 3
    if explainability_status == "Available":
        confidence += 5
    if calibration_status in {"Complete", "Incomplete"}:
        confidence += 4
    if clinical_validation_status == "Not Established":
        confidence -= 2
    confidence = min(90, max(60, confidence))

    recommendation = (
        "Evidence supports research review and institution collaboration. Clinical validation, compliance review, "
        "and deployment governance remain required before any clinical or production claim."
    )

    return EvidenceReviewDecision(
        evidence_strength=evidence_strength,
        privacy_status=privacy_status,
        explainability_status=explainability_status,
        calibration_status=calibration_status,
        clinical_validation_status=clinical_validation_status,
        deployment_readiness=deployment_readiness,
        recommendation=recommendation,
        confidence=confidence,
    )
