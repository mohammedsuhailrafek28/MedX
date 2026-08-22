from __future__ import annotations

from datetime import datetime
from enum import Enum

from sqlalchemy import JSON, DateTime, Enum as SqlEnum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db import Base


def enum_column(enum_type: type[Enum], *, length: int) -> SqlEnum:
    return SqlEnum(enum_type, native_enum=False, validate_strings=True, create_constraint=True, length=length)


class FederationExperimentStatus(str, Enum):
    CREATED = "CREATED"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class FederationRoundStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class FederationClientStatus(str, Enum):
    PENDING = "PENDING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class FederationEventStatus(str, Enum):
    INFO = "INFO"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class FederationExperiment(Base):
    __tablename__ = "federation_experiments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    scenario: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[FederationExperimentStatus] = mapped_column(
        enum_column(FederationExperimentStatus, length=24), nullable=False, default=FederationExperimentStatus.CREATED
    )
    flower_version: Mapped[str] = mapped_column(String(40), nullable=False)
    model_type: Mapped[str] = mapped_column(String(80), nullable=False)
    feature_schema_version: Mapped[str] = mapped_column(String(40), nullable=False)
    deterministic_seed: Mapped[int] = mapped_column(Integer, nullable=False, default=20260807)
    dataset_manifest_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    configured_rounds: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    current_round: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    prototype_label: Mapped[str] = mapped_column(Text, nullable=False)
    failure_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    rounds = relationship("FederationRound", back_populates="experiment", cascade="all, delete-orphan")
    client_results = relationship("FederationClientResult", back_populates="experiment", cascade="all, delete-orphan")
    model_versions = relationship("FederationModelVersion", back_populates="experiment", cascade="all, delete-orphan")
    events = relationship("FederationEvent", back_populates="experiment", cascade="all, delete-orphan")


class FederationRound(Base):
    __tablename__ = "federation_rounds"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    participating_client_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    aggregated_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    global_parameter_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    model_weights_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    artifact_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    status: Mapped[FederationRoundStatus] = mapped_column(
        enum_column(FederationRoundStatus, length=24), nullable=False, default=FederationRoundStatus.PENDING
    )
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    experiment = relationship("FederationExperiment", back_populates="rounds")


class FederationClientResult(Base):
    __tablename__ = "federation_client_results"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    local_sample_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    workflow_derived_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    synthetic_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    positive_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    missing_evidence_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    evaluated_sample_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    feature_schema_version: Mapped[str] = mapped_column(String(40), nullable=False)
    dataset_manifest_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    local_train_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    local_evaluation_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    class_distribution_summary: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    parameter_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    update_norm: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    training_duration_seconds: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[FederationClientStatus] = mapped_column(
        enum_column(FederationClientStatus, length=24), nullable=False, default=FederationClientStatus.PENDING
    )
    failure_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    experiment = relationship("FederationExperiment", back_populates="client_results")
    hospital = relationship("Hospital")


class FederationModelVersion(Base):
    __tablename__ = "federation_model_versions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    model_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    model_weights_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    artifact_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    schema_version: Mapped[str] = mapped_column(String(40), nullable=False)
    artifact_path: Mapped[str] = mapped_column(String(260), nullable=False)
    evaluation_metrics: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    experiment = relationship("FederationExperiment", back_populates="model_versions")


class FederationEvent(Base):
    __tablename__ = "federation_events"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    experiment_id: Mapped[int] = mapped_column(ForeignKey("federation_experiments.id"), nullable=False, index=True)
    round_number: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    hospital_id: Mapped[int | None] = mapped_column(ForeignKey("hospitals.id"), nullable=True, index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[FederationEventStatus] = mapped_column(
        enum_column(FederationEventStatus, length=24), nullable=False, default=FederationEventStatus.INFO
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False, default="")
    payload: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    experiment = relationship("FederationExperiment", back_populates="events")
    hospital = relationship("Hospital")
