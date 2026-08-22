from __future__ import annotations

from datetime import datetime
from enum import Enum

from sqlalchemy import JSON, DateTime, Enum as SqlEnum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db import Base


def enum_column(enum_type: type[Enum], *, length: int) -> SqlEnum:
    return SqlEnum(enum_type, native_enum=False, validate_strings=True, create_constraint=True, length=length)


class SentinelRunStatus(str, Enum):
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED_SAFE = "FAILED_SAFE"
    FAILED = "FAILED"


class SentinelAggregationAction(str, Enum):
    ACCEPT = "ACCEPT"
    DOWNWEIGHT = "DOWNWEIGHT"
    QUARANTINE = "QUARANTINE"


class SentinelDeploymentRecommendation(str, Enum):
    ALLOW = "ALLOW"
    FLAG_FOR_REVIEW = "FLAG_FOR_REVIEW"
    ABSTAIN_TO_LOCAL_FALLBACK = "ABSTAIN_TO_LOCAL_FALLBACK"


class SentinelProofVerificationStatus(str, Enum):
    VERIFIED = "VERIFIED"
    UNVERIFIED = "UNVERIFIED"
    FAILED = "FAILED"


class SentinelRun(Base):
    __tablename__ = "sentinel_runs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    policy_version: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    scenario: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[SentinelRunStatus] = mapped_column(enum_column(SentinelRunStatus, length=24), nullable=False)
    previous_global_model_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    aggregated_model_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    safe_round_outcome: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    failure_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    experiment = relationship("FederationExperiment")
    client_assessments = relationship("SentinelClientAssessment", back_populates="run", cascade="all, delete-orphan")
    site_assessments = relationship("SentinelSiteAssessment", back_populates="run", cascade="all, delete-orphan")
    events = relationship("SentinelEvent", back_populates="run", cascade="all, delete-orphan")


class SentinelClientAssessment(Base):
    __tablename__ = "sentinel_client_assessments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("sentinel_runs.id"), nullable=False, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    integrity_status: Mapped[str] = mapped_column(String(40), nullable=False)
    update_trust_score: Mapped[float] = mapped_column(Float, nullable=False)
    aggregation_action: Mapped[SentinelAggregationAction] = mapped_column(enum_column(SentinelAggregationAction, length=24), nullable=False)
    original_sample_weight: Mapped[int] = mapped_column(Integer, nullable=False)
    trust_multiplier: Mapped[float] = mapped_column(Float, nullable=False)
    effective_aggregation_weight: Mapped[int] = mapped_column(Integer, nullable=False)
    signal_summaries: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    flags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    parameter_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    update_norm: Mapped[float] = mapped_column(Float, nullable=False)
    policy_version: Mapped[str] = mapped_column(String(80), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    run = relationship("SentinelRun", back_populates="client_assessments")
    hospital = relationship("Hospital")


class SentinelSiteAssessment(Base):
    __tablename__ = "sentinel_site_assessments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("sentinel_runs.id"), nullable=False, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    site_safety_score: Mapped[float] = mapped_column(Float, nullable=False)
    isolated_local_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    global_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    metric_deltas: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    false_negative_delta: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    deployment_recommendation: Mapped[SentinelDeploymentRecommendation] = mapped_column(
        enum_column(SentinelDeploymentRecommendation, length=32), nullable=False
    )
    fallback_recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    flags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    policy_version: Mapped[str] = mapped_column(String(80), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    run = relationship("SentinelRun", back_populates="site_assessments")
    hospital = relationship("Hospital")


class HospitalTrustState(Base):
    __tablename__ = "hospital_trust_states"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, unique=True, index=True)
    rolling_trust_score: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    accepted_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    downweighted_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    quarantined_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    flagged_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    recent_signal_summary: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    last_decision: Mapped[str] = mapped_column(String(40), nullable=False, default="NONE")
    policy_version: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    hospital = relationship("Hospital")


class SentinelEvent(Base):
    __tablename__ = "sentinel_events"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("sentinel_runs.id"), nullable=False, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    hospital_id: Mapped[int | None] = mapped_column(ForeignKey("hospitals.id"), nullable=True, index=True)
    parent_event_id: Mapped[int | None] = mapped_column(ForeignKey("sentinel_events.id"), nullable=True)
    agent_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    observation: Mapped[str] = mapped_column(Text, nullable=False)
    decision: Mapped[str] = mapped_column(Text, nullable=False)
    action: Mapped[str] = mapped_column(Text, nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    structured_evidence: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    run = relationship("SentinelRun", back_populates="events")
    hospital = relationship("Hospital")
    parent = relationship("SentinelEvent", remote_side=[id])


class SentinelComparisonProof(Base):
    __tablename__ = "sentinel_comparison_proofs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    scenario: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    deterministic_seed: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    round_count: Mapped[int] = mapped_column(Integer, nullable=False)
    dataset_manifest_hash: Mapped[str] = mapped_column(String(260), nullable=False, index=True)
    feature_schema_version: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    model_type: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    baseline_experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    sentinel_experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    sentinel_run_id: Mapped[int] = mapped_column(ForeignKey("sentinel_runs.id"), nullable=False, index=True)
    baseline_model_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    protected_model_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    baseline_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    sentinel_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    client_actions: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    site_recommendations: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False, default=list)
    verification_status: Mapped[SentinelProofVerificationStatus] = mapped_column(
        enum_column(SentinelProofVerificationStatus, length=24), nullable=False, default=SentinelProofVerificationStatus.UNVERIFIED
    )
    verification_summary: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    limitations: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    baseline_experiment = relationship("FederationExperiment", foreign_keys=[baseline_experiment_id])
    sentinel_experiment = relationship("FederationExperiment", foreign_keys=[sentinel_experiment_id])
    sentinel_run = relationship("SentinelRun")
