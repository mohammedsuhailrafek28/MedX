from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from backend.app.models.federation import FederationClientStatus
from backend.app.models.federation import FederationEventStatus
from backend.app.models.federation import FederationExperimentStatus
from backend.app.models.federation import FederationRoundStatus


class FederationPrototypeActorRead(BaseModel):
    id: int
    name: str
    email: str
    hospital_id: int

    model_config = ConfigDict(from_attributes=True)


class FederationPrototypeContextRead(BaseModel):
    admin_header_name: str
    recommended_admin_id_env_var: str
    flower_version: str
    execution_mode: str
    ray_required: bool
    admins: list[FederationPrototypeActorRead] = Field(default_factory=list)
    prototype_label: str
    limitations: list[str] = Field(default_factory=list)


class FederationExperimentCreateRequest(BaseModel):
    name: str
    scenario: str = "baseline"
    configured_rounds: int = 3
    deterministic_seed: int = 20260807


class FederationExperimentRunRequest(BaseModel):
    rounds: int | None = None
    sentinel_enabled: bool = False


class FederationHospitalDatasetRead(BaseModel):
    hospital_id: int
    hospital_code: str
    hospital_name: str
    deterministic_seed: int
    schema_version: str
    dataset_manifest_hash: str
    workflow_derived_count: int
    synthetic_count: int
    total_count: int
    positive_rate: float
    missing_evidence_rate: float
    train_count: int
    validation_count: int
    class_distribution: dict[str, int]
    source_breakdown: dict[str, int]


class FederationExperimentRead(BaseModel):
    id: int
    name: str
    scenario: str
    status: FederationExperimentStatus
    flower_version: str
    model_type: str
    feature_schema_version: str
    deterministic_seed: int
    dataset_manifest_hash: str
    configured_rounds: int
    current_round: int
    prototype_label: str
    failure_message: str | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FederationRoundRead(BaseModel):
    id: int
    experiment_id: int
    round_number: int
    participating_client_count: int
    aggregated_metrics: dict[str, object] = Field(default_factory=dict)
    global_parameter_hash: str
    model_weights_hash: str
    artifact_hash: str
    status: FederationRoundStatus
    duration_seconds: float | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FederationClientResultRead(BaseModel):
    id: int
    experiment_id: int
    round_number: int
    hospital_id: int
    local_sample_count: int
    workflow_derived_count: int
    synthetic_count: int
    positive_rate: float
    missing_evidence_rate: float
    evaluated_sample_count: int
    feature_schema_version: str
    dataset_manifest_hash: str
    local_train_metrics: dict[str, object] = Field(default_factory=dict)
    local_evaluation_metrics: dict[str, object] = Field(default_factory=dict)
    class_distribution_summary: dict[str, object] = Field(default_factory=dict)
    parameter_hash: str
    update_norm: float
    training_duration_seconds: float
    status: FederationClientStatus
    failure_reason: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FederationModelVersionRead(BaseModel):
    id: int
    experiment_id: int
    round_number: int
    model_hash: str
    model_weights_hash: str
    artifact_hash: str
    schema_version: str
    artifact_path: str
    evaluation_metrics: dict[str, object] = Field(default_factory=dict)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FederationEventRead(BaseModel):
    id: int
    experiment_id: int
    round_number: int | None
    hospital_id: int | None
    event_type: str
    status: FederationEventStatus
    title: str
    detail: str
    payload: dict[str, object] = Field(default_factory=dict)
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FederationRunResponse(BaseModel):
    experiment: FederationExperimentRead
    datasets: list[FederationHospitalDatasetRead] = Field(default_factory=list)
    rounds: list[FederationRoundRead] = Field(default_factory=list)
    client_results: list[FederationClientResultRead] = Field(default_factory=list)
    model_versions: list[FederationModelVersionRead] = Field(default_factory=list)
    events: list[FederationEventRead] = Field(default_factory=list)
    participating_hospitals: list[int] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    round0_global_metrics: dict[str, dict[str, float]] = Field(default_factory=dict)
    isolated_local_metrics: dict[str, dict[str, float]] = Field(default_factory=dict)
    final_global_metrics: dict[str, dict[str, float]] = Field(default_factory=dict)
    macro_round0_global_metrics: dict[str, dict[str, float]] = Field(default_factory=dict)
    macro_isolated_local_metrics: dict[str, dict[str, float]] = Field(default_factory=dict)
    macro_final_global_metrics: dict[str, dict[str, float]] = Field(default_factory=dict)
    final_model_weights_hash: str = ""
    final_artifact_hash: str = ""
    final_artifact_path: str = ""


class EvidenceLineageRead(BaseModel):
    evidence_id: int
    near_miss_id: int | None
    hospital_id: int
    hospital_code: str
    state: str
    dataset_manifest_hash: str
    federation_experiment_id: int | None
    client_result_id: int | None
    model_version_id: int | None
    model_weights_hash: str
    audit_correlation_id: str
    privacy_label: str
    structured_pattern: dict[str, object] = Field(default_factory=dict)
    patient_identifiers_excluded: bool = True
    created_at: datetime
    updated_at: datetime


class FederationInferenceRequest(BaseModel):
    prescription_id: int
    model_version_id: int


class FederationInferenceResponse(BaseModel):
    receiving_hospital: dict[str, object]
    prescription_id: int
    model_version_id: int
    model_weights_hash: str
    artifact_hash: str
    feature_schema_version: str
    prototype_model_score: float
    signal_band: str
    model_provenance: dict[str, object]
    lineage_summary: dict[str, object]
    deterministic_safety_findings: list[dict[str, object]] = Field(default_factory=list)
    counterfactual_results: list[dict[str, object]] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    prototype_label: str = "Prototype federated risk signal. Not a clinically validated probability."
