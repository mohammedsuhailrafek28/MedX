from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ResearchArtifact:
    key: str
    title: str
    source_name: str
    artifact_type: str
    product_use: str
    claim_boundary: str


RESEARCH_ARTIFACTS: tuple[ResearchArtifact, ...] = (
    ResearchArtifact(
        key="benchmark_report",
        title="ChestMNIST benchmark reports",
        source_name="CHESTMNIST_RESEARCH_RESULTS.md",
        artifact_type="Benchmark report",
        product_use="Evidence viewer and model comparison context",
        claim_boundary="Research benchmark only; not clinical validation.",
    ),
    ResearchArtifact(
        key="calibration_analysis",
        title="Calibration analysis",
        source_name="CALIBRATION_ANALYSIS.md",
        artifact_type="Metric analysis",
        product_use="Model evidence and thresholding caveat display",
        claim_boundary="Calibration evidence is available only when prediction artifacts are exported.",
    ),
    ResearchArtifact(
        key="healthcare_gap",
        title="Healthcare readiness gap analysis",
        source_name="HEALTHCARE_READINESS_GAP_ANALYSIS.md",
        artifact_type="Readiness analysis",
        product_use="Compliance gap tracker inputs",
        claim_boundary="Gap analysis does not establish HIPAA or GDPR compliance.",
    ),
    ResearchArtifact(
        key="development_diary",
        title="Development diary",
        source_name="DEVELOPMENT_DIARY.md",
        artifact_type="Engineering log",
        product_use="Research traceability and implementation history",
        claim_boundary="Diary entries are engineering evidence, not regulatory audit records.",
    ),
)
