from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

import numpy as np


SENTINEL_POLICY_VERSION = "sentinel-policy-v1"
SENTINEL_LIMITATIONS = [
    "Sentinel is a deterministic localhost prototype around Flower aggregation.",
    "Sentinel inspects model-update summaries, in-memory parameters, and aggregate metrics only.",
    "Raw hospital records and raw model parameter arrays are not persisted centrally.",
    "No differential privacy, secure aggregation, encrypted transport, formal poisoning guarantee, clinical validation, or production security is provided.",
]


class AggregationAction(str, Enum):
    ACCEPT = "ACCEPT"
    DOWNWEIGHT = "DOWNWEIGHT"
    QUARANTINE = "QUARANTINE"


class DeploymentRecommendation(str, Enum):
    ALLOW = "ALLOW"
    FLAG_FOR_REVIEW = "FLAG_FOR_REVIEW"
    ABSTAIN_TO_LOCAL_FALLBACK = "ABSTAIN_TO_LOCAL_FALLBACK"


@dataclass(slots=True)
class SentinelPolicy:
    version: str = SENTINEL_POLICY_VERSION
    min_valid_clients: int = 2
    noisy_downweight_multiplier: float = 0.35
    low_quality_downweight_multiplier: float = 0.5
    severe_deviation_mad_multiplier: float = 6.0
    moderate_deviation_mad_multiplier: float = 3.0
    cosine_quarantine_threshold: float = -0.25
    cosine_downweight_threshold: float = 0.05
    min_sample_count: int = 100
    recall_regression_flag: float = 0.08
    recall_regression_fallback: float = 0.12
    false_negative_regression_fallback: int = 2
    low_recall_floor: float = 0.6


@dataclass(slots=True)
class SentinelUpdateEnvelope:
    hospital_id: int
    hospital_code: str
    round_number: int
    feature_schema_version: str
    dataset_manifest_hash: str
    expected_manifest_hash: str
    sample_count: int
    workflow_derived_count: int
    synthetic_count: int
    positive_rate: float
    missing_evidence_rate: float
    class_distribution: dict[str, int]
    local_metrics: dict[str, float]
    training_duration_seconds: float
    execution_status: str
    parameter_hash: str
    update_norm: float
    parameters: list[np.ndarray] = field(repr=False)
    previous_parameters: list[np.ndarray] = field(repr=False)


@dataclass(slots=True)
class IntegrityDecision:
    status: str
    passed: bool
    flags: list[str]
    signal_summary: dict[str, object]
    explanation: str


@dataclass(slots=True)
class UpdateTrustDecision:
    trust_score: float
    signal_scores: dict[str, float]
    flags: list[str]
    aggregation_action: AggregationAction
    aggregation_multiplier: float
    explanation: str


@dataclass(slots=True)
class SentinelClientDecision:
    hospital_id: int
    hospital_code: str
    round_number: int
    integrity: IntegrityDecision
    trust: UpdateTrustDecision
    original_sample_weight: int
    effective_sample_weight: int
    parameter_hash: str
    update_norm: float
    policy_version: str


@dataclass(slots=True)
class SiteSafetyDecision:
    hospital_id: int
    hospital_code: str
    round_number: int
    site_safety_score: float
    deployment_recommendation: DeploymentRecommendation
    fallback_recommendation: str
    flags: list[str]
    metric_deltas: dict[str, float]
    isolated_local_metrics: dict[str, float]
    global_metrics: dict[str, float]
    explanation: str
    policy_version: str


@dataclass(slots=True)
class SentinelEventRecord:
    round_number: int | None
    hospital_id: int | None
    agent_name: str
    event_type: str
    status: str
    observation: str
    decision: str
    action: str
    explanation: str
    structured_evidence: dict[str, object]


@dataclass(slots=True)
class SentinelRoundRecord:
    round_number: int
    policy_version: str
    scenario: str
    status: str
    previous_global_model_hash: str
    aggregated_model_hash: str
    safe_round_outcome: str
    failure_reason: str | None
    client_decisions: list[SentinelClientDecision] = field(default_factory=list)
    site_assessments: list[SiteSafetyDecision] = field(default_factory=list)
    events: list[SentinelEventRecord] = field(default_factory=list)
