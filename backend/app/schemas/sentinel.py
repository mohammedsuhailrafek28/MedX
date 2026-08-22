from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from backend.app.models.sentinel import SentinelAggregationAction
from backend.app.models.sentinel import SentinelDeploymentRecommendation
from backend.app.models.sentinel import SentinelProofVerificationStatus
from backend.app.models.sentinel import SentinelRunStatus


class SentinelPrototypeContextRead(BaseModel):
    admin_header_name: str
    recommended_admin_id_env_var: str
    policy: dict[str, object]
    supported_scenarios: list[str]
    limitations: list[str]
    admins: list[dict[str, object]] = Field(default_factory=list)


class SentinelRunRead(BaseModel):
    id: int
    experiment_id: int
    round_number: int
    policy_version: str
    scenario: str
    status: SentinelRunStatus
    previous_global_model_hash: str
    aggregated_model_hash: str
    safe_round_outcome: str
    failure_reason: str | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SentinelClientAssessmentRead(BaseModel):
    id: int
    run_id: int
    experiment_id: int
    round_number: int
    hospital_id: int
    integrity_status: str
    update_trust_score: float
    aggregation_action: SentinelAggregationAction
    original_sample_weight: int
    trust_multiplier: float
    effective_aggregation_weight: int
    signal_summaries: dict[str, object] = Field(default_factory=dict)
    flags: list[str] = Field(default_factory=list)
    explanation: str
    parameter_hash: str
    update_norm: float
    policy_version: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SentinelSiteAssessmentRead(BaseModel):
    id: int
    run_id: int
    experiment_id: int
    round_number: int
    hospital_id: int
    site_safety_score: float
    isolated_local_metrics: dict[str, object] = Field(default_factory=dict)
    global_metrics: dict[str, object] = Field(default_factory=dict)
    metric_deltas: dict[str, object] = Field(default_factory=dict)
    false_negative_delta: float
    deployment_recommendation: SentinelDeploymentRecommendation
    fallback_recommendation: str
    flags: list[str] = Field(default_factory=list)
    explanation: str
    policy_version: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HospitalTrustStateRead(BaseModel):
    id: int
    hospital_id: int
    rolling_trust_score: float
    accepted_count: int
    downweighted_count: int
    quarantined_count: int
    flagged_count: int
    recent_signal_summary: dict[str, object] = Field(default_factory=dict)
    last_decision: str
    policy_version: str
    updated_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SentinelEventRead(BaseModel):
    id: int
    run_id: int
    experiment_id: int
    round_number: int | None
    hospital_id: int | None
    parent_event_id: int | None
    agent_name: str
    event_type: str
    status: str
    observation: str
    decision: str
    action: str
    explanation: str
    structured_evidence: dict[str, object] = Field(default_factory=dict)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SentinelRunDetailRead(BaseModel):
    run: SentinelRunRead
    client_assessments: list[SentinelClientAssessmentRead] = Field(default_factory=list)
    site_assessments: list[SentinelSiteAssessmentRead] = Field(default_factory=list)
    events: list[SentinelEventRead] = Field(default_factory=list)


class SentinelCompareRequest(BaseModel):
    scenario: str = "baseline"
    rounds: int = 3
    seed: int = 20260807
    name: str = "Stage 5 Sentinel comparison"


class SentinelCompareResponse(BaseModel):
    scenario: str
    seed: int
    rounds: int
    baseline_experiment_id: int
    sentinel_experiment_id: int
    sentinel_run_id: int
    baseline_metrics: dict[str, object]
    sentinel_metrics: dict[str, object]
    client_actions: list[dict[str, object]]
    site_safety_recommendations: list[dict[str, object]]
    baseline_model_hash: str
    protected_model_hash: str
    false_negative_comparison: dict[str, object]
    limitations: list[str]


class SentinelComparisonProofRead(BaseModel):
    id: int
    scenario: str
    deterministic_seed: int
    round_count: int
    dataset_manifest_hash: str
    feature_schema_version: str
    model_type: str
    baseline_experiment_id: int
    sentinel_experiment_id: int
    sentinel_run_id: int
    baseline_model_hash: str
    protected_model_hash: str
    baseline_metrics: dict[str, object] = Field(default_factory=dict)
    sentinel_metrics: dict[str, object] = Field(default_factory=dict)
    client_actions: list[dict[str, object]] = Field(default_factory=list)
    site_recommendations: list[dict[str, object]] = Field(default_factory=list)
    verification_status: SentinelProofVerificationStatus
    verification_summary: dict[str, object] = Field(default_factory=dict)
    limitations: list[str] = Field(default_factory=list)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SentinelReplayResponse(BaseModel):
    label: str
    proof: SentinelComparisonProofRead
    run: SentinelRunDetailRead
