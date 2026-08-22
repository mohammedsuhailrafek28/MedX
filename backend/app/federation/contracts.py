from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path


FEATURE_SCHEMA_VERSION = "medx-federation-v1"
SYNTHETIC_DATASET_VERSION = "medx-synthetic-federation-v1"
MODEL_TYPE = "torch_logistic_binary_v1"
DEFAULT_DETERMINISTIC_SEED = 20260807
WORKFLOW_PROVENANCE = "workflow_derived_prototype"
SYNTHETIC_PROVENANCE = "deterministic_synthetic_case"
PROTOTYPE_LIMITATIONS = [
    "Raw synthetic records remain inside each simulated hospital client.",
    "Flower exchanges model parameters and aggregate metrics only.",
    "This experimental learning signal does not replace deterministic clinical rules.",
    "Synthetic federation cases are deterministic demonstration data, not observed hospital outcomes.",
    "No differential privacy, secure aggregation, encryption, or clinical validation is provided in Stage 4B.",
]


@dataclass(slots=True)
class HospitalDatasetSummary:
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


@dataclass(slots=True)
class ClientEnvelope:
    hospital_id: int
    experiment_id: int
    round_number: int
    sample_count: int
    feature_schema_version: str
    dataset_manifest_hash: str
    workflow_derived_count: int
    synthetic_count: int
    positive_rate: float
    missing_evidence_rate: float
    parameter_hash: str
    update_norm: float
    local_metrics: dict[str, float]
    evaluation_metrics: dict[str, float]
    class_distribution_summary: dict[str, int]
    training_duration_seconds: float
    execution_status: str
    failure_details: str | None = None


@dataclass(slots=True)
class RoundAggregate:
    round_number: int
    participating_clients: int
    metrics: dict[str, float]
    model_weights_hash: str
    artifact_hash: str
    duration_seconds: float
    artifact_path: Path


@dataclass(slots=True)
class ExperimentRuntimeSummary:
    experiment_id: int
    rounds_completed: int
    participating_hospitals: list[int]
    round_metrics: list[dict[str, object]] = field(default_factory=list)
    final_model_hash: str = ""
    final_artifact_path: str = ""
