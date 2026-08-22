from __future__ import annotations

import contextlib
import random
import socket
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path

import flwr as fl
import numpy as np
import torch

from backend.app.federation.dataset import HospitalDataset
from backend.app.federation.evaluation import aggregate_scalar_metrics
from backend.app.federation.evaluation import evaluate_model
from backend.app.federation.evaluation import train_local_model
from backend.app.federation.flower_client import MedxFlowerClient
from backend.app.federation.flower_strategy import MedxFedAvg
from backend.app.federation.model import create_model
from backend.app.federation.model import get_parameters
from backend.app.federation.model import hash_parameters
from backend.app.federation.model import save_model_artifact
from backend.app.federation.model import set_parameters
from backend.app.sentinel.contracts import SentinelRoundRecord
from backend.app.sentinel.coordinator import SentinelCoordinator


@dataclass(slots=True)
class RoundRuntimeRecord:
    round_number: int
    participating_clients: int
    participating_hospitals: list[int]
    model_weights_hash: str
    artifact_hash: str
    artifact_path: Path
    aggregated_metrics: dict[str, object] = field(default_factory=dict)
    client_fit_metrics: list[dict[str, object]] = field(default_factory=list)
    client_eval_metrics: list[dict[str, object]] = field(default_factory=list)
    sentinel_round: SentinelRoundRecord | None = None
    duration_seconds: float = 0.0


@dataclass(slots=True)
class RunnerResult:
    flower_version: str
    execution_mode: str
    rounds: list[RoundRuntimeRecord]
    participating_hospitals: list[int]
    round0_global_metrics: dict[str, dict[str, float]]
    isolated_local_metrics: dict[str, dict[str, float]]
    final_global_metrics: dict[str, dict[str, float]]
    macro_round0_global_metrics: dict[str, dict[str, float]]
    macro_isolated_local_metrics: dict[str, dict[str, float]]
    macro_final_global_metrics: dict[str, dict[str, float]]
    final_model_weights_hash: str
    final_artifact_hash: str
    final_artifact_path: str
    dataset_manifest_hashes: dict[str, str]
    invoked_flower: bool
    sentinel_enabled: bool = False
    sentinel_policy_version: str = ""
    sentinel_rounds: list[SentinelRoundRecord] = field(default_factory=list)
    sentinel_trust_state: dict[int, dict[str, object]] = field(default_factory=dict)


def _set_deterministic_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.use_deterministic_algorithms(True, warn_only=True)


class _Collector:
    def __init__(
        self,
        datasets: list[HospitalDataset],
        artifact_dir: Path,
        *,
        sentinel_coordinator: SentinelCoordinator | None = None,
        round0_global_metrics: dict[str, dict[str, float]] | None = None,
        isolated_local_metrics: dict[str, dict[str, float]] | None = None,
    ):
        self.datasets = datasets
        self.artifact_dir = artifact_dir
        self.sentinel_coordinator = sentinel_coordinator
        self.round0_global_metrics = round0_global_metrics or {}
        self.isolated_local_metrics = isolated_local_metrics or {}
        self.rounds: dict[int, RoundRuntimeRecord] = {}
        self.lock = threading.Lock()
        self.invoked_flower = False
        self._round_started_at: dict[int, float] = {}
        self._previous_round_eval_by_code: dict[str, dict[str, float]] = {}

    def on_fit_round(self, round_number: int, parameters, results) -> None:
        with self.lock:
            self.invoked_flower = True
            self._round_started_at.setdefault(round_number, time.perf_counter())
            model = create_model()
            set_parameters(model, parameters)
            artifact_path = self.artifact_dir / f"round_{round_number}.pt"
            artifact_hash = save_model_artifact(model, artifact_path)
            model_weights_hash = hash_parameters(parameters)
            sorted_metrics = [dict(metrics) for _client, metrics in sorted(results, key=lambda entry: int(entry[1].get("hospital_id", 0)))]
            round_record = self.rounds.setdefault(
                round_number,
                RoundRuntimeRecord(
                    round_number=round_number,
                    participating_clients=len(results),
                    participating_hospitals=[int(metrics.get("hospital_id", 0)) for metrics in sorted_metrics],
                    model_weights_hash=model_weights_hash,
                    artifact_hash=artifact_hash,
                    artifact_path=artifact_path,
                ),
            )
            round_record.participating_clients = len(results)
            round_record.participating_hospitals = [int(metrics.get("hospital_id", 0)) for metrics in sorted_metrics]
            round_record.model_weights_hash = model_weights_hash
            round_record.artifact_hash = artifact_hash
            round_record.client_fit_metrics = sorted_metrics
            train_metric_groups = [
                {
                    "loss": float(metrics.get("loss", 0.0)),
                    "accuracy": float(metrics.get("accuracy", 0.0)),
                    "precision": float(metrics.get("precision", 0.0)),
                    "recall": float(metrics.get("recall", 0.0)),
                    "f1": float(metrics.get("f1", 0.0)),
                    "abstention_recall": float(metrics.get("abstention_recall", 0.0)),
                    "false_negative_count": float(metrics.get("false_negative_count", 0.0)),
                    "evaluated_sample_count": float(metrics.get("sample_count", 0.0)),
                }
                for metrics in sorted_metrics
            ]
            round_record.aggregated_metrics.update(
                {
                    "macro_train_metrics": aggregate_scalar_metrics(train_metric_groups)["macro"],
                    "weighted_train_metrics": aggregate_scalar_metrics(train_metric_groups)["weighted"],
                }
            )

    def on_evaluate_round(self, round_number: int, results) -> None:
        with self.lock:
            sorted_metrics = [dict(metrics) for _client, metrics in sorted(results, key=lambda entry: int(entry[1].get("hospital_id", 0)))]
            round_record = self.rounds.setdefault(
                round_number,
                RoundRuntimeRecord(
                    round_number=round_number,
                    participating_clients=len(results),
                    participating_hospitals=[int(metrics.get("hospital_id", 0)) for metrics in sorted_metrics],
                    model_weights_hash="",
                    artifact_hash="",
                    artifact_path=self.artifact_dir / f"round_{round_number}.pt",
                ),
            )
            round_record.client_eval_metrics = sorted_metrics
            eval_by_code: dict[str, dict[str, float]] = {}
            datasets_by_id = {dataset.hospital_id: dataset for dataset in self.datasets}
            for metrics in sorted_metrics:
                dataset = datasets_by_id.get(int(metrics.get("hospital_id", 0)))
                if dataset is None:
                    continue
                eval_by_code[dataset.hospital_code] = {
                    "loss": float(metrics.get("validation_loss", 0.0)),
                    "accuracy": float(metrics.get("validation_accuracy", 0.0)),
                    "precision": float(metrics.get("validation_precision", 0.0)),
                    "recall": float(metrics.get("validation_recall", 0.0)),
                    "f1": float(metrics.get("validation_f1", 0.0)),
                    "abstention_recall": float(metrics.get("validation_abstention_recall", 0.0)),
                    "false_negative_count": float(metrics.get("validation_false_negative_count", 0.0)),
                    "evaluated_sample_count": float(metrics.get("validation_evaluated_sample_count", 0.0)),
                    "sample_count": float(dataset.sample_count),
                }
            evaluation_metric_groups = [
                {
                    "loss": float(metrics.get("validation_loss", 0.0)),
                    "accuracy": float(metrics.get("validation_accuracy", 0.0)),
                    "precision": float(metrics.get("validation_precision", 0.0)),
                    "recall": float(metrics.get("validation_recall", 0.0)),
                    "f1": float(metrics.get("validation_f1", 0.0)),
                    "abstention_recall": float(metrics.get("validation_abstention_recall", 0.0)),
                    "false_negative_count": float(metrics.get("validation_false_negative_count", 0.0)),
                    "evaluated_sample_count": float(metrics.get("validation_evaluated_sample_count", 0.0)),
                }
                for metrics in sorted_metrics
            ]
            round_record.aggregated_metrics.update(
                {
                    "macro_validation_metrics": aggregate_scalar_metrics(evaluation_metric_groups)["macro"],
                    "weighted_validation_metrics": aggregate_scalar_metrics(evaluation_metric_groups)["weighted"],
                }
            )
            if self.sentinel_coordinator is not None and round_number in self.sentinel_coordinator.rounds:
                self.sentinel_coordinator.assess_site_safety(
                    round_number=round_number,
                    round0_metrics=self.round0_global_metrics,
                    isolated_local_metrics=self.isolated_local_metrics,
                    previous_global_metrics=self._previous_round_eval_by_code or None,
                    current_global_metrics=eval_by_code,
                    hospital_ids_by_code={dataset.hospital_code: dataset.hospital_id for dataset in self.datasets},
                )
                round_record.sentinel_round = self.sentinel_coordinator.rounds[round_number]
            self._previous_round_eval_by_code = eval_by_code
            round_record.duration_seconds = time.perf_counter() - self._round_started_at.get(round_number, time.perf_counter())

    def on_sentinel_round(self, sentinel_round: SentinelRoundRecord) -> None:
        with self.lock:
            round_record = self.rounds.setdefault(
                sentinel_round.round_number,
                RoundRuntimeRecord(
                    round_number=sentinel_round.round_number,
                    participating_clients=0,
                    participating_hospitals=[],
                    model_weights_hash="",
                    artifact_hash="",
                    artifact_path=self.artifact_dir / f"round_{sentinel_round.round_number}.pt",
                ),
            )
            round_record.sentinel_round = sentinel_round


def _find_free_port() -> int:
    with contextlib.closing(socket.socket(socket.AF_INET, socket.SOCK_STREAM)) as sock:
        sock.bind(("127.0.0.1", 0))
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        return int(sock.getsockname()[1])


def _evaluate_model_per_hospital(model, datasets: list[HospitalDataset]) -> tuple[dict[str, dict[str, float]], dict[str, dict[str, float]]]:
    hospital_metrics: dict[str, dict[str, float]] = {}
    for dataset in datasets:
        loss, metrics = evaluate_model(model, dataset.validation_features, dataset.validation_labels)
        hospital_metrics[dataset.hospital_code] = {
            "loss": float(loss),
            "accuracy": float(metrics["accuracy"]),
            "precision": float(metrics["precision"]),
            "recall": float(metrics["recall"]),
            "f1": float(metrics["f1"]),
            "abstention_recall": float(metrics["abstention_recall"]),
            "false_negative_count": float(metrics["false_negative_count"]),
            "evaluated_sample_count": float(metrics["evaluated_sample_count"]),
            "sample_count": float(dataset.sample_count),
        }
    return hospital_metrics, aggregate_scalar_metrics(list(hospital_metrics.values()))


def _evaluate_isolated_local_models(initial_parameters: list[np.ndarray], datasets: list[HospitalDataset]) -> tuple[dict[str, dict[str, float]], dict[str, dict[str, float]]]:
    hospital_metrics: dict[str, dict[str, float]] = {}
    for dataset in datasets:
        local_model = create_model(dataset.deterministic_seed)
        set_parameters(local_model, initial_parameters)
        train_local_model(local_model, dataset.train_features, dataset.train_labels)
        loss, metrics = evaluate_model(local_model, dataset.validation_features, dataset.validation_labels)
        hospital_metrics[dataset.hospital_code] = {
            "loss": float(loss),
            "accuracy": float(metrics["accuracy"]),
            "precision": float(metrics["precision"]),
            "recall": float(metrics["recall"]),
            "f1": float(metrics["f1"]),
            "abstention_recall": float(metrics["abstention_recall"]),
            "false_negative_count": float(metrics["false_negative_count"]),
            "evaluated_sample_count": float(metrics["evaluated_sample_count"]),
            "sample_count": float(dataset.sample_count),
        }
    return hospital_metrics, aggregate_scalar_metrics(list(hospital_metrics.values()))


def run_flower_federation(
    *,
    experiment_id: int,
    datasets: list[HospitalDataset],
    rounds: int,
    artifact_dir: Path,
    seed: int,
    sentinel_enabled: bool = False,
    scenario: str = "baseline",
) -> RunnerResult:
    if len(datasets) < 3:
        raise RuntimeError("Stage 4B requires three simulated hospital datasets")
    if any(dataset.sample_count == 0 for dataset in datasets):
        raise RuntimeError("Each hospital requires local learning evidence before federation can run")

    _set_deterministic_seed(seed)
    ordered_datasets = sorted(datasets, key=lambda dataset: dataset.hospital_code)
    artifact_dir.mkdir(parents=True, exist_ok=True)
    initial_model = create_model(seed)
    initial_parameters = get_parameters(initial_model)
    round0_global_metrics, macro_round0_global_metrics = _evaluate_model_per_hospital(initial_model, ordered_datasets)
    isolated_local_metrics, macro_isolated_local_metrics = _evaluate_isolated_local_models(initial_parameters, ordered_datasets)
    sentinel_coordinator = SentinelCoordinator(scenario=scenario) if sentinel_enabled else None
    collector = _Collector(
        ordered_datasets,
        artifact_dir,
        sentinel_coordinator=sentinel_coordinator,
        round0_global_metrics=round0_global_metrics,
        isolated_local_metrics=isolated_local_metrics,
    )

    def evaluate_fn(server_round, parameters, _config):
        model = create_model(seed)
        set_parameters(model, parameters)
        _hospital_metrics, aggregated = _evaluate_model_per_hospital(model, ordered_datasets)
        macro_metrics = {f"macro_{key}": value for key, value in aggregated["macro"].items()}
        weighted_metrics = {f"weighted_{key}": value for key, value in aggregated["weighted"].items()}
        loss = float(aggregated["weighted"].get("loss", 0.0))
        return loss, {**macro_metrics, **weighted_metrics, "server_round": float(server_round)}

    strategy = MedxFedAvg(
        on_fit_round=collector.on_fit_round,
        on_evaluate_round=collector.on_evaluate_round,
        datasets=ordered_datasets,
        previous_parameters=[array.copy() for array in initial_parameters],
        sentinel_coordinator=sentinel_coordinator,
        scenario=scenario,
        seed=seed,
        on_sentinel_round=collector.on_sentinel_round,
        fraction_fit=1.0,
        fraction_evaluate=1.0,
        min_fit_clients=3,
        min_available_clients=3,
        min_evaluate_clients=3,
        evaluate_fn=evaluate_fn,
        initial_parameters=fl.common.ndarrays_to_parameters(initial_parameters),
    )

    port = _find_free_port()
    address = f"127.0.0.1:{port}"
    server_error: list[BaseException] = []
    client_errors: list[tuple[int, BaseException]] = []

    def server_target() -> None:
        try:
            fl.server.start_server(
                server_address=address,
                config=fl.server.ServerConfig(num_rounds=rounds),
                strategy=strategy,
            )
        except BaseException as exc:  # pragma: no cover
            server_error.append(exc)

    server_thread = threading.Thread(target=server_target, name=f"medx-flower-server-{experiment_id}", daemon=True)
    server_thread.start()
    time.sleep(1.0)

    client_threads: list[threading.Thread] = []
    for order, dataset in enumerate(ordered_datasets):
        client = MedxFlowerClient(dataset=dataset, experiment_id=experiment_id, model_seed=seed + order + 1)

        def client_target(local_client=client) -> None:
            try:
                fl.client.start_numpy_client(server_address=address, client=local_client)
            except BaseException as exc:  # pragma: no cover
                client_errors.append((local_client.dataset.hospital_id, exc))

        thread = threading.Thread(target=client_target, name=f"medx-flower-client-{dataset.hospital_code}", daemon=True)
        thread.start()
        client_threads.append(thread)

    for thread in client_threads:
        thread.join(timeout=60)
    server_thread.join(timeout=60)

    if server_error:
        raise RuntimeError(f"Flower server failed: {server_error[0]}")
    if client_errors:
        hospital_id, exc = client_errors[0]
        raise RuntimeError(f"Flower client for hospital {hospital_id} failed: {exc}")
    if server_thread.is_alive():
        raise RuntimeError("Flower server did not shut down cleanly")
    if any(thread.is_alive() for thread in client_threads):
        raise RuntimeError("One or more Flower clients did not shut down cleanly")

    round_records = [collector.rounds[index] for index in sorted(collector.rounds)]
    if len(round_records) < rounds:
        raise RuntimeError(f"Expected {rounds} completed rounds but captured {len(round_records)}")

    final_model = create_model(seed)
    final_parameters = initial_parameters
    final_artifact_hash = ""
    if round_records:
        final_model.load_state_dict(torch.load(round_records[-1].artifact_path, map_location="cpu"))
        final_parameters = get_parameters(final_model)
        final_artifact_hash = round_records[-1].artifact_hash
    final_model_weights_hash = hash_parameters(final_parameters)
    final_global_metrics, macro_final_global_metrics = _evaluate_model_per_hospital(final_model, ordered_datasets)
    final_artifact_path = str(round_records[-1].artifact_path)

    return RunnerResult(
        flower_version=fl.__version__,
        execution_mode="flwr.server.start_server + flwr.client.start_numpy_client",
        rounds=round_records,
        participating_hospitals=[dataset.hospital_id for dataset in ordered_datasets],
        round0_global_metrics=round0_global_metrics,
        isolated_local_metrics=isolated_local_metrics,
        final_global_metrics=final_global_metrics,
        macro_round0_global_metrics=macro_round0_global_metrics,
        macro_isolated_local_metrics=macro_isolated_local_metrics,
        macro_final_global_metrics=macro_final_global_metrics,
        final_model_weights_hash=final_model_weights_hash,
        final_artifact_hash=final_artifact_hash,
        final_artifact_path=final_artifact_path,
        dataset_manifest_hashes={dataset.hospital_code: dataset.manifest_hash for dataset in ordered_datasets},
        invoked_flower=collector.invoked_flower,
        sentinel_enabled=sentinel_enabled,
        sentinel_policy_version=sentinel_coordinator.policy.version if sentinel_coordinator is not None else "",
        sentinel_rounds=[sentinel_coordinator.rounds[index] for index in sorted(sentinel_coordinator.rounds)] if sentinel_coordinator is not None else [],
        sentinel_trust_state={key: dict(value) for key, value in sentinel_coordinator.trust_state.items()} if sentinel_coordinator is not None else {},
    )
