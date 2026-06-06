from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum


class GapStatus(StrEnum):
    NOT_STARTED = "not_started"
    PARTIAL = "partial"
    RESEARCH_ONLY = "research_only"
    BLOCKED = "blocked"


@dataclass(frozen=True)
class ComplianceGap:
    key: str
    label: str
    status: GapStatus
    evidence: str
    next_step: str


COMPLIANCE_GAPS: tuple[ComplianceGap, ...] = (
    ComplianceGap(
        key="hipaa",
        label="HIPAA gap status",
        status=GapStatus.RESEARCH_ONLY,
        evidence="Healthcare readiness analysis exists, but compliance controls are not implemented.",
        next_step="Map administrative, physical, and technical safeguards with legal review.",
    ),
    ComplianceGap(
        key="gdpr",
        label="GDPR gap status",
        status=GapStatus.RESEARCH_ONLY,
        evidence="Privacy-preserving research architecture exists, but GDPR rights workflows are absent.",
        next_step="Define lawful basis, data subject rights, retention, and DPIA workflow requirements.",
    ),
    ComplianceGap(
        key="clinical_validation",
        label="Clinical validation gap",
        status=GapStatus.BLOCKED,
        evidence="ChestMNIST benchmarks are research evidence, not prospective clinical validation.",
        next_step="Design expert-reviewed validation protocol before any clinical claims.",
    ),
    ComplianceGap(
        key="audit_trail",
        label="Audit trail gap",
        status=GapStatus.PARTIAL,
        evidence="FedMed emits telemetry, but MedX has no regulated audit trail service.",
        next_step="Specify immutable event model, retention rules, and review workflows.",
    ),
    ComplianceGap(
        key="security",
        label="Security gap",
        status=GapStatus.PARTIAL,
        evidence="FedMed includes security tests; MedX still needs product authentication and hardening.",
        next_step="Add threat model, authentication, authorization, secrets, and deployment controls.",
    ),
)


def gap_by_key(key: str) -> ComplianceGap:
    return next(gap for gap in COMPLIANCE_GAPS if gap.key == key)
