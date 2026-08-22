from __future__ import annotations

import time

import flwr as fl

from backend.app.federation.contracts import ClientEnvelope
from backend.app.federation.dataset import HospitalDataset
from backend.app.federation.evaluation import evaluate_model
from backend.app.federation.evaluation import train_local_model
from backend.app.federation.model import create_model
from backend.app.federation.model import get_parameters
from backend.app.federation.model import hash_parameters
from backend.app.federation.model import set_parameters


class MedxFlowerClient(fl.client.NumPyClient):
    def __init__(self, *, dataset: HospitalDataset, experiment_id: int, model_seed: int):
        self.dataset = dataset
        self.experiment_id = experiment_id
        self.model = create_model(model_seed)
        self._latest_fit_metrics: dict[str, float] = {}

    def get_parameters(self, config):
        return get_parameters(self.model)

    def fit(self, parameters, config):
        start = time.perf_counter()
        set_parameters(self.model, parameters)
        baseline = self.get_parameters(config)
        train_metrics = train_local_model(self.model, self.dataset.train_features, self.dataset.train_labels)
        updated = get_parameters(self.model)
        duration = time.perf_counter() - start
        update_norm = 0.0
        for before, after in zip(baseline, updated, strict=True):
            update_norm += float((((after - before) ** 2).sum()) ** 0.5)
        self._latest_fit_metrics = {
            "loss": float(train_metrics["loss"]),
            "accuracy": float(train_metrics["accuracy"]),
            "precision": float(train_metrics["precision"]),
            "recall": float(train_metrics["recall"]),
            "abstention_recall": float(train_metrics["abstention_recall"]),
            "false_negative_count": float(train_metrics["false_negative_count"]),
            "training_duration_seconds": duration,
            "update_norm": update_norm,
        }
        metrics = {
            **self._latest_fit_metrics,
            "hospital_id": self.dataset.hospital_id,
            "sample_count": self.dataset.sample_count,
            "feature_schema_version": self.dataset.schema_version,
            "dataset_manifest_hash": self.dataset.manifest_hash,
            "workflow_derived_count": self.dataset.workflow_derived_count,
            "synthetic_count": self.dataset.synthetic_count,
            "positive_rate": self.dataset.positive_rate,
            "missing_evidence_rate": self.dataset.missing_evidence_rate,
            "parameter_hash": hash_parameters(updated),
            "class_positive_count": self.dataset.class_distribution["escalate_or_abstain"],
            "class_negative_count": self.dataset.class_distribution["routine_or_safe"],
        }
        return updated, len(self.dataset.train_features), metrics

    def evaluate(self, parameters, config):
        set_parameters(self.model, parameters)
        loss, metrics = evaluate_model(self.model, self.dataset.validation_features, self.dataset.validation_labels)
        return float(loss), len(self.dataset.validation_features), {
            "hospital_id": self.dataset.hospital_id,
            "validation_loss": float(loss),
            "validation_accuracy": float(metrics["accuracy"]),
            "validation_precision": float(metrics["precision"]),
            "validation_recall": float(metrics["recall"]),
            "validation_f1": float(metrics["f1"]),
            "validation_abstention_recall": float(metrics["abstention_recall"]),
            "validation_false_negative_count": float(metrics["false_negative_count"]),
            "validation_evaluated_sample_count": float(metrics["evaluated_sample_count"]),
            "validation_positive_rate": float(metrics["positive_rate"]),
        }

    def build_envelope(self, round_number: int) -> ClientEnvelope:
        return ClientEnvelope(
            hospital_id=self.dataset.hospital_id,
            experiment_id=self.experiment_id,
            round_number=round_number,
            sample_count=self.dataset.sample_count,
            feature_schema_version=self.dataset.schema_version,
            dataset_manifest_hash=self.dataset.manifest_hash,
            workflow_derived_count=self.dataset.workflow_derived_count,
            synthetic_count=self.dataset.synthetic_count,
            positive_rate=self.dataset.positive_rate,
            missing_evidence_rate=self.dataset.missing_evidence_rate,
            parameter_hash="",
            update_norm=float(self._latest_fit_metrics.get("update_norm", 0.0)),
            local_metrics={key: float(value) for key, value in self._latest_fit_metrics.items() if key not in {"training_duration_seconds", "update_norm"}},
            evaluation_metrics={},
            class_distribution_summary=self.dataset.class_distribution,
            training_duration_seconds=float(self._latest_fit_metrics.get("training_duration_seconds", 0.0)),
            execution_status="COMPLETED",
        )
