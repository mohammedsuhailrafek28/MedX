from __future__ import annotations

from typing import Callable
from flwr.common import NDArrays
from flwr.common import Scalar
from flwr.common import ndarrays_to_parameters
from flwr.common import parameters_to_ndarrays
from flwr.common.typing import FitRes
from flwr.server.client_proxy import ClientProxy
from flwr.server.strategy import FedAvg

from backend.app.federation.dataset import HospitalDataset
from backend.app.federation.model import hash_parameters
from backend.app.sentinel.contracts import AggregationAction
from backend.app.sentinel.contracts import SentinelRoundRecord
from backend.app.sentinel.contracts import SentinelUpdateEnvelope
from backend.app.sentinel.coordinator import SentinelCoordinator
from backend.app.sentinel.scenarios import apply_scenario_to_fit_metrics


class MedxFedAvg(FedAvg):
    def __init__(
        self,
        *,
        on_fit_round: Callable[[int, NDArrays, list[tuple[ClientProxy, dict[str, Scalar]]]], None],
        on_evaluate_round: Callable[[int, list[tuple[ClientProxy, dict[str, Scalar]]]], None],
        datasets: list[HospitalDataset] | None = None,
        previous_parameters: NDArrays | None = None,
        sentinel_coordinator: SentinelCoordinator | None = None,
        scenario: str = "baseline",
        seed: int = 20260807,
        on_sentinel_round: Callable[[SentinelRoundRecord], None] | None = None,
        **kwargs,
    ):
        super().__init__(**kwargs)
        self._on_fit_round = on_fit_round
        self._on_evaluate_round = on_evaluate_round
        self._datasets_by_id = {dataset.hospital_id: dataset for dataset in datasets or []}
        self._previous_parameters = previous_parameters
        self._sentinel_coordinator = sentinel_coordinator
        self._scenario = scenario
        self._seed = seed
        self._on_sentinel_round = on_sentinel_round

    def aggregate_fit(self, server_round, results, failures):
        sorted_results = sorted(results, key=lambda entry: int(entry[1].metrics.get("hospital_id", 0)))
        aggregation_results = self._apply_sentinel(server_round, sorted_results)
        if not aggregation_results and self._previous_parameters is not None:
            parameters = ndarrays_to_parameters(self._previous_parameters)
            metrics = {"sentinel_safe_round": 1.0}
            self._on_fit_round(server_round, self._previous_parameters, [])
            return parameters, metrics
        aggregated = super().aggregate_fit(server_round, aggregation_results, failures)
        if aggregated is not None:
            parameters, _metrics = aggregated
            ndarrays = parameters_to_ndarrays(parameters)
            if self._sentinel_coordinator is not None:
                self._sentinel_coordinator.record_aggregation_hash(
                    round_number=server_round,
                    aggregated_model_hash=hash_parameters(ndarrays),
                )
            self._previous_parameters = ndarrays
            metrics = [(client, fit_res.metrics) for client, fit_res in aggregation_results]
            self._on_fit_round(server_round, parameters_to_ndarrays(parameters), metrics)
        return aggregated

    def aggregate_evaluate(self, server_round, results, failures):
        sorted_results = sorted(results, key=lambda entry: int(entry[1].metrics.get("hospital_id", 0)))
        aggregated = super().aggregate_evaluate(server_round, sorted_results, failures)
        metrics = [(client, evaluate_res.metrics) for client, evaluate_res in sorted_results]
        self._on_evaluate_round(server_round, metrics)
        return aggregated

    def _apply_sentinel(self, server_round: int, results: list[tuple[ClientProxy, FitRes]]) -> list[tuple[ClientProxy, FitRes]]:
        if self._previous_parameters is None:
            return results

        transformed_results: list[tuple[ClientProxy, FitRes]] = []
        envelopes: list[SentinelUpdateEnvelope] = []
        for client, fit_res in results:
            hospital_id = int(fit_res.metrics.get("hospital_id", 0))
            dataset = self._datasets_by_id.get(hospital_id)
            parameters = parameters_to_ndarrays(fit_res.parameters)
            metrics = dict(fit_res.metrics)
            hospital_code = dataset.hospital_code if dataset is not None else str(hospital_id)
            next_parameters, next_metrics, scenario_flags = apply_scenario_to_fit_metrics(
                scenario=self._scenario,
                hospital_code=hospital_code,
                round_number=server_round,
                seed=self._seed,
                previous_parameters=self._previous_parameters,
                parameters=parameters,
                metrics=metrics,
            )
            if scenario_flags:
                next_metrics["sentinel_scenario_flags"] = ",".join(scenario_flags)
            next_fit_res = FitRes(
                status=fit_res.status,
                parameters=ndarrays_to_parameters(next_parameters),
                num_examples=fit_res.num_examples,
                metrics=next_metrics,
            )
            transformed_results.append((client, next_fit_res))
            if dataset is not None:
                envelopes.append(
                    SentinelUpdateEnvelope(
                        hospital_id=hospital_id,
                        hospital_code=dataset.hospital_code,
                        round_number=server_round,
                        feature_schema_version=str(next_metrics.get("feature_schema_version", "")),
                        dataset_manifest_hash=str(next_metrics.get("dataset_manifest_hash", "")),
                        expected_manifest_hash=dataset.manifest_hash,
                        sample_count=int(next_metrics.get("sample_count", fit_res.num_examples)),
                        workflow_derived_count=int(next_metrics.get("workflow_derived_count", dataset.workflow_derived_count)),
                        synthetic_count=int(next_metrics.get("synthetic_count", dataset.synthetic_count)),
                        positive_rate=float(next_metrics.get("positive_rate", dataset.positive_rate)),
                        missing_evidence_rate=float(next_metrics.get("missing_evidence_rate", dataset.missing_evidence_rate)),
                        class_distribution=dataset.class_distribution,
                        local_metrics={
                            "loss": float(next_metrics.get("loss", 0.0)),
                            "accuracy": float(next_metrics.get("accuracy", 0.0)),
                            "precision": float(next_metrics.get("precision", 0.0)),
                            "recall": float(next_metrics.get("recall", 0.0)),
                            "f1": float(next_metrics.get("f1", 0.0)),
                            "abstention_recall": float(next_metrics.get("abstention_recall", 0.0)),
                            "false_negative_count": float(next_metrics.get("false_negative_count", 0.0)),
                        },
                        training_duration_seconds=float(next_metrics.get("training_duration_seconds", 0.0)),
                        execution_status=str(next_metrics.get("execution_status", "COMPLETED")),
                        parameter_hash=str(next_metrics.get("parameter_hash", "")),
                        update_norm=float(next_metrics.get("update_norm", 0.0)),
                        parameters=next_parameters,
                        previous_parameters=self._previous_parameters,
                    )
                )

        if self._sentinel_coordinator is None:
            return transformed_results

        round_record = self._sentinel_coordinator.assess_updates(
            round_number=server_round,
            previous_global_model_hash=hash_parameters(self._previous_parameters),
            envelopes=envelopes,
        )
        decisions_by_hospital = {decision.hospital_id: decision for decision in round_record.client_decisions}
        adjusted_results: list[tuple[ClientProxy, FitRes]] = []
        for client, fit_res in transformed_results:
            hospital_id = int(fit_res.metrics.get("hospital_id", 0))
            decision = decisions_by_hospital.get(hospital_id)
            if decision is None or decision.trust.aggregation_action == AggregationAction.QUARANTINE:
                continue
            metrics = dict(fit_res.metrics)
            metrics.update(
                {
                    "sentinel_policy_version": decision.policy_version,
                    "sentinel_trust_score": decision.trust.trust_score,
                    "sentinel_aggregation_action": decision.trust.aggregation_action.value,
                    "sentinel_trust_multiplier": decision.trust.aggregation_multiplier,
                    "sentinel_effective_sample_weight": decision.effective_sample_weight,
                    "sentinel_flags": ",".join(decision.trust.flags + decision.integrity.flags),
                }
            )
            adjusted_results.append(
                (
                    client,
                    FitRes(
                        status=fit_res.status,
                        parameters=fit_res.parameters,
                        num_examples=decision.effective_sample_weight,
                        metrics=metrics,
                    ),
                )
            )
        if self._on_sentinel_round is not None:
            self._on_sentinel_round(round_record)
        if round_record.status == "FAILED_SAFE":
            return []
        return adjusted_results
