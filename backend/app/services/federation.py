from __future__ import annotations

import asyncio
import hashlib
import threading
from datetime import UTC
from datetime import datetime
from pathlib import Path

import flwr
import torch
from sqlalchemy import select

from backend.app.federation import DEFAULT_DETERMINISTIC_SEED
from backend.app.federation import FEATURE_SCHEMA_VERSION
from backend.app.federation import MODEL_TYPE
from backend.app.federation import PROTOTYPE_LIMITATIONS
from backend.app.federation.dataset import FEATURE_NAMES
from backend.app.federation.dataset import build_hospital_dataset
from backend.app.federation.model import create_model
from backend.app.federation.runner import RunnerResult
from backend.app.federation.runner import run_flower_federation
from backend.app.models.federation import FederationClientStatus
from backend.app.models.federation import FederationEventStatus
from backend.app.models.federation import FederationExperimentStatus
from backend.app.models.federation import FederationRoundStatus
from backend.app.models.clinical import UserRole
from backend.app.models.sentinel import HospitalTrustState
from backend.app.models.sentinel import SentinelAggregationAction
from backend.app.models.sentinel import SentinelClientAssessment
from backend.app.models.sentinel import SentinelDeploymentRecommendation
from backend.app.models.sentinel import SentinelEvent
from backend.app.models.sentinel import SentinelRun
from backend.app.models.sentinel import SentinelRunStatus
from backend.app.models.sentinel import SentinelSiteAssessment
from backend.app.repositories.federation import FederationRepository
from backend.app.services.clinical_errors import ClinicalServiceError


class FederationService:
    _run_lock = threading.Lock()

    def __init__(self, repository: FederationRepository):
        self.repository = repository

    async def _require_admin(self, admin_id: int):
        admin = await self.repository.get_federation_admin(admin_id)
        if admin is None:
            raise ClinicalServiceError(403, "Prototype federation workflow requires a federation admin identity")
        return admin

    async def prototype_context(self):
        admins = await self.repository.list_federation_admins()
        return {
            "admin_header_name": "X-Federation-Admin-Id",
            "recommended_admin_id_env_var": "NEXT_PUBLIC_MEDX_FEDERATION_ADMIN_ID",
            "flower_version": flwr.__version__,
            "execution_mode": "flwr.server.start_server + flwr.client.start_numpy_client",
            "ray_required": False,
            "admins": admins,
            "prototype_label": "Prototype Flower federation context. Localhost only and synthetic data only.",
            "limitations": PROTOTYPE_LIMITATIONS,
        }

    async def create_experiment(self, admin_id: int, *, name: str, scenario: str, configured_rounds: int, deterministic_seed: int):
        await self._require_admin(admin_id)
        experiment = await self.repository.create_experiment(
            name=name,
            scenario=scenario,
            status=FederationExperimentStatus.CREATED,
            flower_version=flwr.__version__,
            model_type=MODEL_TYPE,
            feature_schema_version=FEATURE_SCHEMA_VERSION,
            deterministic_seed=deterministic_seed,
            dataset_manifest_hash="",
            configured_rounds=configured_rounds,
            current_round=0,
            prototype_label="Prototype Flower federation experiment. Synthetic and non-clinical.",
            failure_message=None,
            started_at=None,
            completed_at=None,
        )
        await self.repository.create_event(
            experiment_id=experiment.id,
            round_number=None,
            hospital_id=None,
            event_type="EXPERIMENT_CREATED",
            status=FederationEventStatus.COMPLETED,
            title="Federation experiment created",
            detail="A prototype Flower federation experiment was created.",
            payload={"scenario": scenario, "configured_rounds": configured_rounds, "deterministic_seed": deterministic_seed},
        )
        await self.repository.commit()
        return experiment

    async def run_experiment(self, admin_id: int, experiment_id: int, *, rounds: int | None = None, sentinel_enabled: bool = False):
        await self._require_admin(admin_id)
        experiment = await self.repository.get_experiment(experiment_id)
        if experiment is None:
            raise ClinicalServiceError(404, "Federation experiment not found")
        if experiment.status == FederationExperimentStatus.RUNNING:
            raise ClinicalServiceError(409, "Federation experiment is already running")
        if experiment.status == FederationExperimentStatus.COMPLETED:
            raise ClinicalServiceError(409, "Federation experiment already completed")
        if not self._run_lock.acquire(blocking=False):
            raise ClinicalServiceError(409, "Another federation run is already active")
        try:
            experiment.status = FederationExperimentStatus.RUNNING
            experiment.started_at = datetime.now(UTC)
            experiment.failure_message = None
            await self.repository.create_event(
                experiment_id=experiment.id,
                round_number=None,
                hospital_id=None,
                event_type="FLOWER_SERVER_STARTED",
                status=FederationEventStatus.RUNNING,
                title="Flower server starting",
                detail="Prototype Flower federation server is starting on localhost.",
                payload={"flower_version": flwr.__version__},
            )
            await self.repository.commit()
            dataset_summaries, runner_result = await self._execute_runner(
                experiment.id,
                rounds or experiment.configured_rounds,
                experiment.deterministic_seed,
                sentinel_enabled=sentinel_enabled,
                scenario=experiment.scenario,
            )
            await self._persist_runner_result(experiment_id, dataset_summaries, runner_result)
            experiment = await self.repository.get_experiment(experiment_id)
            return await self._build_run_response(experiment, dataset_summaries, runner_result=runner_result)
        except Exception as exc:
            experiment = await self.repository.get_experiment(experiment_id)
            if experiment is not None:
                experiment.status = FederationExperimentStatus.FAILED
                experiment.failure_message = str(exc)
                experiment.completed_at = datetime.now(UTC)
                await self.repository.create_event(
                    experiment_id=experiment.id,
                    round_number=None,
                    hospital_id=None,
                    event_type="EXPERIMENT_FAILED",
                    status=FederationEventStatus.FAILED,
                    title="Federation experiment failed",
                    detail=str(exc),
                    payload={"error_type": type(exc).__name__},
                )
                await self.repository.commit()
            raise
        finally:
            self._run_lock.release()

    async def _execute_runner(self, experiment_id: int, rounds: int, deterministic_seed: int, *, sentinel_enabled: bool = False, scenario: str = "baseline"):
        hospitals = await self.repository.list_hospitals()
        dataset_objects = []
        for hospital in sorted(hospitals, key=lambda current: current.code):
            evidence = await self.repository.list_hospital_evidence(hospital.id)
            dataset = build_hospital_dataset(hospital, evidence, base_seed=deterministic_seed)
            if dataset.sample_count:
                dataset_objects.append(dataset)
        dataset_objects = dataset_objects[:3]
        if len(dataset_objects) < 3:
            raise ClinicalServiceError(409, "Three hospital datasets with local learning evidence are required")
        artifact_dir = Path("artifacts") / "federation" / f"experiment_{experiment_id}"
        runner_result = await asyncio.to_thread(
            run_flower_federation,
            experiment_id=experiment_id,
            datasets=dataset_objects,
            rounds=rounds,
            artifact_dir=artifact_dir,
            seed=deterministic_seed,
            sentinel_enabled=sentinel_enabled,
            scenario=scenario,
        )
        return [dataset.summary() for dataset in dataset_objects], runner_result

    async def _persist_runner_result(self, experiment_id: int, datasets, runner_result: RunnerResult) -> None:
        experiment = await self.repository.get_experiment(experiment_id)
        if experiment is None:
            raise ClinicalServiceError(404, "Federation experiment not found")
        experiment.dataset_manifest_hash = "|".join(sorted(summary.dataset_manifest_hash for summary in datasets))
        for summary in datasets:
            await self.repository.create_event(
                experiment_id=experiment_id,
                round_number=None,
                hospital_id=summary.hospital_id,
                event_type="CLIENT_SELECTED",
                status=FederationEventStatus.COMPLETED,
                title="Hospital client selected",
                detail=f"{summary.hospital_name} contributed {summary.total_count} local samples.",
                payload={
                    "dataset_manifest_hash": summary.dataset_manifest_hash,
                    "workflow_derived_count": summary.workflow_derived_count,
                    "synthetic_count": summary.synthetic_count,
                    "positive_rate": summary.positive_rate,
                    "missing_evidence_rate": summary.missing_evidence_rate,
                    "class_distribution": summary.class_distribution,
                },
            )
        await self.repository.create_event(
            experiment_id=experiment_id,
            round_number=None,
            hospital_id=None,
            event_type="GLOBAL_EVALUATION_BASELINE",
            status=FederationEventStatus.COMPLETED,
            title="Initial global model evaluated",
            detail="The deterministic initial global model was evaluated locally at each hospital before federation.",
            payload=runner_result.macro_round0_global_metrics,
        )
        for round_record in runner_result.rounds:
            await self.repository.create_round(
                experiment_id=experiment_id,
                round_number=round_record.round_number,
                participating_client_count=round_record.participating_clients,
                aggregated_metrics=round_record.aggregated_metrics,
                global_parameter_hash=round_record.model_weights_hash,
                model_weights_hash=round_record.model_weights_hash,
                artifact_hash=round_record.artifact_hash,
                status=FederationRoundStatus.COMPLETED,
                duration_seconds=round_record.duration_seconds,
                started_at=datetime.now(UTC),
                completed_at=datetime.now(UTC),
            )
            await self.repository.create_event(
                experiment_id=experiment_id,
                round_number=round_record.round_number,
                hospital_id=None,
                event_type="ROUND_COMPLETED",
                status=FederationEventStatus.COMPLETED,
                title=f"Round {round_record.round_number} completed",
                detail="Flower aggregation and evaluation completed for this round.",
                payload={
                    "participating_hospitals": round_record.participating_hospitals,
                    "aggregated_metrics": round_record.aggregated_metrics,
                    "model_weights_hash": round_record.model_weights_hash,
                    "artifact_hash": round_record.artifact_hash,
                },
            )
            by_hospital_eval = {
                int(metrics.get("hospital_id", 0)): metrics for metrics in round_record.client_eval_metrics if metrics.get("hospital_id") is not None
            }
            by_hospital_summary = {summary.hospital_id: summary for summary in datasets}
            for fit_metrics in round_record.client_fit_metrics:
                hospital_id = int(fit_metrics.get("hospital_id", 0))
                eval_metrics = by_hospital_eval.get(hospital_id, {})
                summary = by_hospital_summary[hospital_id]
                client_result = await self.repository.create_client_result(
                    experiment_id=experiment_id,
                    round_number=round_record.round_number,
                    hospital_id=hospital_id,
                    local_sample_count=int(fit_metrics.get("sample_count", 0)),
                    workflow_derived_count=summary.workflow_derived_count,
                    synthetic_count=summary.synthetic_count,
                    positive_rate=summary.positive_rate,
                    missing_evidence_rate=summary.missing_evidence_rate,
                    evaluated_sample_count=int(eval_metrics.get("validation_evaluated_sample_count", 0)),
                    feature_schema_version=str(fit_metrics.get("feature_schema_version", FEATURE_SCHEMA_VERSION)),
                    dataset_manifest_hash=str(fit_metrics.get("dataset_manifest_hash", summary.dataset_manifest_hash)),
                    local_train_metrics={
                        "loss": float(fit_metrics.get("loss", 0.0)),
                        "accuracy": float(fit_metrics.get("accuracy", 0.0)),
                        "precision": float(fit_metrics.get("precision", 0.0)),
                        "recall": float(fit_metrics.get("recall", 0.0)),
                        "f1": float(fit_metrics.get("f1", 0.0)),
                        "abstention_recall": float(fit_metrics.get("abstention_recall", 0.0)),
                        "false_negative_count": float(fit_metrics.get("false_negative_count", 0.0)),
                    },
                    local_evaluation_metrics={
                        "loss": float(eval_metrics.get("validation_loss", 0.0)),
                        "accuracy": float(eval_metrics.get("validation_accuracy", 0.0)),
                        "precision": float(eval_metrics.get("validation_precision", 0.0)),
                        "recall": float(eval_metrics.get("validation_recall", 0.0)),
                        "f1": float(eval_metrics.get("validation_f1", 0.0)),
                        "abstention_recall": float(eval_metrics.get("validation_abstention_recall", 0.0)),
                        "false_negative_count": float(eval_metrics.get("validation_false_negative_count", 0.0)),
                        "evaluated_sample_count": float(eval_metrics.get("validation_evaluated_sample_count", 0.0)),
                    },
                    class_distribution_summary=summary.class_distribution,
                    parameter_hash=str(fit_metrics.get("parameter_hash", "")),
                    update_norm=float(fit_metrics.get("update_norm", 0.0)),
                    training_duration_seconds=float(fit_metrics.get("training_duration_seconds", 0.0)),
                    status=FederationClientStatus.COMPLETED,
                    failure_reason=None,
                )
                lineages = await self.repository.list_stage8_lineage_for_hospital(hospital_id)
                for lineage in lineages:
                    if lineage.federation_experiment_id in {None, experiment_id}:
                        lineage.state = "INCLUDED_IN_EXPERIMENT"
                        lineage.dataset_manifest_hash = summary.dataset_manifest_hash
                        lineage.federation_experiment_id = experiment_id
                        lineage.client_result_id = client_result.id
                await self.repository.create_event(
                    experiment_id=experiment_id,
                    round_number=round_record.round_number,
                    hospital_id=hospital_id,
                    event_type="CLIENT_UPDATE_RECEIVED",
                    status=FederationEventStatus.COMPLETED,
                    title="Client update received",
                    detail=f"Hospital {hospital_id} completed local fit/evaluate for round {round_record.round_number}.",
                    payload={
                        "parameter_hash": fit_metrics.get("parameter_hash"),
                        "update_norm": fit_metrics.get("update_norm", 0.0),
                        "dataset_manifest_hash": summary.dataset_manifest_hash,
                        "evaluated_sample_count": eval_metrics.get("validation_evaluated_sample_count", 0.0),
                    },
                )
            model_version = await self.repository.create_model_version(
                experiment_id=experiment_id,
                round_number=round_record.round_number,
                model_hash=round_record.model_weights_hash,
                model_weights_hash=round_record.model_weights_hash,
                artifact_hash=round_record.artifact_hash,
                schema_version=FEATURE_SCHEMA_VERSION,
                artifact_path=str(round_record.artifact_path),
                evaluation_metrics=round_record.aggregated_metrics,
            )
            for lineage in await self.repository.list_stage8_lineage():
                if lineage.federation_experiment_id == experiment_id:
                    lineage.state = "MODEL_VERSION_AVAILABLE"
                    lineage.model_version_id = model_version.id
                    lineage.model_weights_hash = model_version.model_weights_hash
            if round_record.sentinel_round is not None:
                await self._persist_sentinel_round(
                    experiment_id=experiment_id,
                    datasets=datasets,
                    runner_result=runner_result,
                    sentinel_round=round_record.sentinel_round,
                )
        experiment.status = FederationExperimentStatus.COMPLETED
        experiment.current_round = len(runner_result.rounds)
        experiment.completed_at = datetime.now(UTC)
        experiment.failure_message = None
        await self.repository.create_event(
            experiment_id=experiment_id,
            round_number=None,
            hospital_id=None,
            event_type="EXPERIMENT_COMPLETED",
            status=FederationEventStatus.COMPLETED,
            title="Federation experiment completed",
            detail="The real Flower prototype run completed successfully.",
            payload={
                "round0_global_metrics": runner_result.round0_global_metrics,
                "isolated_local_metrics": runner_result.isolated_local_metrics,
                "final_global_metrics": runner_result.final_global_metrics,
                "macro_round0_global_metrics": runner_result.macro_round0_global_metrics,
                "macro_isolated_local_metrics": runner_result.macro_isolated_local_metrics,
                "macro_final_global_metrics": runner_result.macro_final_global_metrics,
                "final_model_weights_hash": runner_result.final_model_weights_hash,
                "final_artifact_hash": runner_result.final_artifact_hash,
                "final_artifact_path": runner_result.final_artifact_path,
                "dataset_manifest_hashes": runner_result.dataset_manifest_hashes,
                "invoked_flower": runner_result.invoked_flower,
                "sentinel_enabled": runner_result.sentinel_enabled,
                "sentinel_policy_version": runner_result.sentinel_policy_version,
            },
        )
        await self.repository.commit()

    async def _persist_sentinel_round(self, *, experiment_id: int, datasets, runner_result: RunnerResult, sentinel_round) -> None:
        now = datetime.now(UTC)
        status = SentinelRunStatus.COMPLETED if sentinel_round.status == "COMPLETED" else SentinelRunStatus.FAILED_SAFE
        run = SentinelRun(
            experiment_id=experiment_id,
            round_number=sentinel_round.round_number,
            policy_version=sentinel_round.policy_version,
            scenario=sentinel_round.scenario,
            status=status,
            previous_global_model_hash=sentinel_round.previous_global_model_hash,
            aggregated_model_hash=sentinel_round.aggregated_model_hash,
            safe_round_outcome=sentinel_round.safe_round_outcome,
            failure_reason=sentinel_round.failure_reason,
            started_at=now,
            completed_at=now,
        )
        self.repository.session.add(run)
        await self.repository.session.flush()
        datasets_by_id = {summary.hospital_id: summary for summary in datasets}
        for decision in sentinel_round.client_decisions:
            self.repository.session.add(
                SentinelClientAssessment(
                    run_id=run.id,
                    experiment_id=experiment_id,
                    round_number=sentinel_round.round_number,
                    hospital_id=decision.hospital_id,
                    integrity_status=decision.integrity.status,
                    update_trust_score=decision.trust.trust_score,
                    aggregation_action=SentinelAggregationAction(decision.trust.aggregation_action.value),
                    original_sample_weight=decision.original_sample_weight,
                    trust_multiplier=decision.trust.aggregation_multiplier,
                    effective_aggregation_weight=decision.effective_sample_weight,
                    signal_summaries={
                        "integrity": decision.integrity.signal_summary,
                        "trust": decision.trust.signal_scores,
                        "dataset": datasets_by_id[decision.hospital_id].source_breakdown if decision.hospital_id in datasets_by_id else {},
                    },
                    flags=decision.integrity.flags + decision.trust.flags,
                    explanation=decision.trust.explanation,
                    parameter_hash=decision.parameter_hash,
                    update_norm=decision.update_norm,
                    policy_version=decision.policy_version,
                )
            )
        for assessment in sentinel_round.site_assessments:
            self.repository.session.add(
                SentinelSiteAssessment(
                    run_id=run.id,
                    experiment_id=experiment_id,
                    round_number=sentinel_round.round_number,
                    hospital_id=assessment.hospital_id,
                    site_safety_score=assessment.site_safety_score,
                    isolated_local_metrics=assessment.isolated_local_metrics,
                    global_metrics=assessment.global_metrics,
                    metric_deltas=assessment.metric_deltas,
                    false_negative_delta=float(assessment.metric_deltas.get("false_negative_delta_vs_isolated_local", 0.0)),
                    deployment_recommendation=SentinelDeploymentRecommendation(assessment.deployment_recommendation.value),
                    fallback_recommendation=assessment.fallback_recommendation,
                    flags=assessment.flags,
                    explanation=assessment.explanation,
                    policy_version=assessment.policy_version,
                )
            )
        for event in sentinel_round.events:
            self.repository.session.add(
                SentinelEvent(
                    run_id=run.id,
                    experiment_id=experiment_id,
                    round_number=event.round_number,
                    hospital_id=event.hospital_id,
                    parent_event_id=None,
                    agent_name=event.agent_name,
                    event_type=event.event_type,
                    status=event.status,
                    observation=event.observation,
                    decision=event.decision,
                    action=event.action,
                    explanation=event.explanation,
                    structured_evidence=event.structured_evidence,
                )
            )
        for hospital_id, state in runner_result.sentinel_trust_state.items():
            existing = (
                await self.repository.session.execute(select(HospitalTrustState).where(HospitalTrustState.hospital_id == hospital_id))
            ).scalar_one_or_none()
            if existing is None:
                existing = HospitalTrustState(hospital_id=hospital_id)
                self.repository.session.add(existing)
            existing.rolling_trust_score = float(state.get("rolling_trust_score", 100.0))
            existing.accepted_count = int(state.get("accepted_count", 0))
            existing.downweighted_count = int(state.get("downweighted_count", 0))
            existing.quarantined_count = int(state.get("quarantined_count", 0))
            existing.flagged_count = int(state.get("flagged_count", 0))
            existing.recent_signal_summary = dict(state.get("recent_signal_summary", {}))
            existing.last_decision = str(state.get("last_decision", "NONE"))
            existing.policy_version = sentinel_round.policy_version

    async def _build_run_response(self, experiment, datasets, *, runner_result: RunnerResult | None = None):
        rounds = await self.repository.list_rounds(experiment.id)
        clients = await self.repository.list_client_results(experiment.id)
        events = await self.repository.list_events(experiment.id)
        models = sorted(
            [row for row in await self.repository.list_model_versions() if row.experiment_id == experiment.id],
            key=lambda row: (row.round_number, row.id),
        )
        last_model = models[-1] if models else None
        completion_event = next((event for event in reversed(events) if event.event_type == "EXPERIMENT_COMPLETED"), None)
        persisted_payload = completion_event.payload if completion_event is not None else {}
        return {
            "experiment": experiment,
            "datasets": datasets,
            "rounds": rounds,
            "client_results": clients,
            "model_versions": models,
            "events": events,
            "participating_hospitals": [self._dataset_value(summary, "hospital_id") for summary in datasets],
            "limitations": PROTOTYPE_LIMITATIONS,
            "round0_global_metrics": runner_result.round0_global_metrics if runner_result is not None else persisted_payload.get("round0_global_metrics", {}),
            "isolated_local_metrics": runner_result.isolated_local_metrics if runner_result is not None else persisted_payload.get("isolated_local_metrics", {}),
            "final_global_metrics": runner_result.final_global_metrics if runner_result is not None else persisted_payload.get("final_global_metrics", {}),
            "macro_round0_global_metrics": runner_result.macro_round0_global_metrics if runner_result is not None else persisted_payload.get("macro_round0_global_metrics", {}),
            "macro_isolated_local_metrics": runner_result.macro_isolated_local_metrics if runner_result is not None else persisted_payload.get("macro_isolated_local_metrics", {}),
            "macro_final_global_metrics": runner_result.macro_final_global_metrics if runner_result is not None else persisted_payload.get("macro_final_global_metrics", {}),
            "final_model_weights_hash": last_model.model_weights_hash if last_model else "",
            "final_artifact_hash": last_model.artifact_hash if last_model else "",
            "final_artifact_path": last_model.artifact_path if last_model else "",
        }

    @staticmethod
    def _dataset_value(summary, key: str):
        if isinstance(summary, dict):
            return summary.get(key)
        return getattr(summary, key)

    async def get_experiment_detail(self, admin_id: int, experiment_id: int):
        await self._require_admin(admin_id)
        experiment = await self.repository.get_experiment(experiment_id)
        if experiment is None:
            raise ClinicalServiceError(404, "Federation experiment not found")
        events = await self.repository.list_events(experiment_id)
        datasets = []
        hospitals_by_id = {hospital.id: hospital for hospital in await self.repository.list_hospitals()}
        for event in events:
            if event.event_type != "CLIENT_SELECTED" or event.hospital_id is None:
                continue
            hospital = hospitals_by_id.get(event.hospital_id)
            payload = event.payload or {}
            workflow_count = int(payload.get("workflow_derived_count", 0))
            synthetic_count = int(payload.get("synthetic_count", 0))
            total_count = workflow_count + synthetic_count
            class_distribution = dict(payload.get("class_distribution", {}))
            datasets.append(
                {
                    "hospital_id": event.hospital_id,
                    "hospital_code": hospital.code if hospital else f"HOSPITAL-{event.hospital_id}",
                    "hospital_name": hospital.name if hospital else f"Hospital {event.hospital_id}",
                    "deterministic_seed": experiment.deterministic_seed,
                    "schema_version": experiment.feature_schema_version,
                    "dataset_manifest_hash": str(payload.get("dataset_manifest_hash", "")),
                    "workflow_derived_count": workflow_count,
                    "synthetic_count": synthetic_count,
                    "total_count": total_count,
                    "positive_rate": float(payload.get("positive_rate", 0.0)),
                    "missing_evidence_rate": float(payload.get("missing_evidence_rate", 0.0)),
                    "train_count": total_count,
                    "validation_count": 0,
                    "class_distribution": class_distribution,
                    "source_breakdown": {
                        "workflow_derived": workflow_count,
                        "deterministic_synthetic": synthetic_count,
                    },
                }
            )
        return await self._build_run_response(experiment, datasets)

    async def list_experiments(self, admin_id: int):
        await self._require_admin(admin_id)
        return await self.repository.list_experiments()

    async def get_experiment(self, admin_id: int, experiment_id: int):
        await self._require_admin(admin_id)
        experiment = await self.repository.get_experiment(experiment_id)
        if experiment is None:
            raise ClinicalServiceError(404, "Federation experiment not found")
        return experiment

    async def list_rounds(self, admin_id: int, experiment_id: int):
        await self._require_admin(admin_id)
        await self.get_experiment(admin_id, experiment_id)
        return await self.repository.list_rounds(experiment_id)

    async def list_clients(self, admin_id: int, experiment_id: int):
        await self._require_admin(admin_id)
        await self.get_experiment(admin_id, experiment_id)
        return await self.repository.list_client_results(experiment_id)

    async def list_events(self, admin_id: int, experiment_id: int):
        await self._require_admin(admin_id)
        await self.get_experiment(admin_id, experiment_id)
        return await self.repository.list_events(experiment_id)

    async def list_model_versions(self, admin_id: int):
        await self._require_admin(admin_id)
        return await self.repository.list_model_versions()

    async def list_evidence_lineage(self, admin_id: int, *, hospital_code: str | None = None):
        await self._require_admin(admin_id)
        rows = await self.repository.list_stage8_lineage()
        if hospital_code:
            rows = [row for row in rows if row.hospital and row.hospital.code == hospital_code]
        return [self._lineage_payload(row) for row in rows]

    async def infer_prescription(self, doctor_id: int, *, prescription_id: int, model_version_id: int):
        doctor = await self.repository.get_user(doctor_id)
        if doctor is None or doctor.role != UserRole.DOCTOR:
            raise ClinicalServiceError(403, "Prototype federated inference requires a receiving doctor identity")
        prescription = await self.repository.get_prescription(prescription_id)
        if prescription is None:
            raise ClinicalServiceError(404, "Prescription not found")
        if prescription.hospital_id != doctor.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        model_version = await self.repository.get_model_version(model_version_id)
        if model_version is None:
            raise ClinicalServiceError(404, "Federation model version not found")
        artifact_path = Path(model_version.artifact_path)
        if not artifact_path.exists():
            raise ClinicalServiceError(409, "Persisted model artifact is not available for local inference")
        artifact_hash = hashlib.sha256(artifact_path.read_bytes()).hexdigest()
        if artifact_hash != model_version.artifact_hash:
            raise ClinicalServiceError(409, "Persisted model artifact hash validation failed")
        if model_version.schema_version != FEATURE_SCHEMA_VERSION:
            raise ClinicalServiceError(
                409,
                f"Feature schema mismatch rejects prototype inference: expected {FEATURE_SCHEMA_VERSION}, got {model_version.schema_version}",
            )
        model = create_model()
        model.load_state_dict(torch.load(artifact_path, map_location="cpu"))
        model.eval()
        features = torch.tensor([self._features_for_prescription(prescription)], dtype=torch.float32)
        with torch.no_grad():
            score = float(torch.sigmoid(model(features)).item())
        deterministic = self._deterministic_findings_for_prescription(prescription)
        lineages = [
            self._lineage_payload(row)
            for row in await self.repository.list_stage8_lineage()
            if row.model_version_id == model_version.id
        ]
        return {
            "receiving_hospital": {
                "id": prescription.hospital.id,
                "code": prescription.hospital.code,
                "name": prescription.hospital.name,
                "doctor_id": doctor.id,
                "doctor_name": doctor.name,
            },
            "prescription_id": prescription.id,
            "model_version_id": model_version.id,
            "model_weights_hash": model_version.model_weights_hash,
            "artifact_hash": model_version.artifact_hash,
            "feature_schema_version": model_version.schema_version,
            "prototype_model_score": score,
            "signal_band": "elevated supporting signal" if score >= 0.65 else "moderate supporting signal" if score >= 0.4 else "low supporting signal",
            "model_provenance": {
                "experiment_id": model_version.experiment_id,
                "round_number": model_version.round_number,
                "execution_boundary": "Monolithic FastAPI prototype simulates hospital-local execution within one process.",
                "raw_records_moved": False,
            },
            "lineage_summary": {
                "included_evidence_count": len(lineages),
                "lineage": lineages,
            },
            "deterministic_safety_findings": deterministic,
            "counterfactual_results": self._counterfactual_for_prescription(prescription),
            "limitations": [
                "Prototype federated risk signal only; not a clinically validated probability.",
                "Raw patient records are not included in federation persistence or this response.",
                "Deterministic safety findings remain separate from the learned signal.",
                *PROTOTYPE_LIMITATIONS,
            ],
        }

    def _lineage_payload(self, row):
        evidence = row.evidence
        return {
            "evidence_id": row.evidence_id,
            "near_miss_id": row.near_miss_id,
            "hospital_id": row.hospital_id,
            "hospital_code": row.hospital.code if row.hospital else "",
            "state": row.state,
            "dataset_manifest_hash": row.dataset_manifest_hash,
            "federation_experiment_id": row.federation_experiment_id,
            "client_result_id": row.client_result_id,
            "model_version_id": row.model_version_id,
            "model_weights_hash": row.model_weights_hash,
            "audit_correlation_id": row.audit_correlation_id,
            "privacy_label": row.privacy_label,
            "structured_pattern": {
                "alert_type": evidence.alert_type if evidence else "",
                "risk_features": list(evidence.risk_features) if evidence else [],
                "source_type": evidence.source_type.value if evidence else "",
                "outcome_label": evidence.outcome_label.value if evidence else "",
                "near_miss_label": bool(evidence.near_miss_label) if evidence else False,
            },
            "patient_identifiers_excluded": True,
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }

    def _features_for_prescription(self, prescription) -> list[float]:
        patient = prescription.patient
        diagnoses = [entry.lower() for entry in patient.diagnoses]
        meds = [item.medication.generic_name.lower() for item in prescription.items]
        active = [str(entry.get("name", "")).lower() for entry in patient.active_medications]
        allergies = patient.allergies
        has_egfr = any(str(lab.get("name", "")).lower() == "egfr" for lab in patient.relevant_labs)
        features_by_name = {
            "age_band_elderly": 1.0 if patient.age >= 65 else 0.0,
            "ckd_flag": 1.0 if any("kidney" in entry or "ckd" in entry for entry in diagnoses) else 0.0,
            "hypertension_flag": 1.0 if any("hypertension" in entry for entry in diagnoses) else 0.0,
            "diabetes_flag": 1.0 if any("diabetes" in entry for entry in diagnoses) else 0.0,
            "allergy_known_flag": 1.0 if allergies else 0.0,
            "anticoagulant_flag": 1.0 if "warfarin" in active else 0.0,
            "nsaid_flag": 1.0 if "ibuprofen" in meds else 0.0,
            "beta_lactam_flag": 1.0 if "amoxicillin" in meds else 0.0,
            "renal_risk_indicator": 1.0 if has_egfr and "ibuprofen" in meds else 0.0,
            "missing_evidence_indicator": 0.0 if has_egfr else 1.0,
            "high_severity_indicator": 1.0 if ("ibuprofen" in meds and ("warfarin" in active or any("kidney" in entry for entry in diagnoses))) else 0.0,
            "pharmacist_hold_indicator": 0.0,
            "near_miss_indicator": 0.0,
            "dispense_indicator": 0.0,
        }
        return [features_by_name[name] for name in FEATURE_NAMES]

    def _deterministic_findings_for_prescription(self, prescription) -> list[dict[str, object]]:
        findings = []
        diagnoses = [entry.lower() for entry in prescription.patient.diagnoses]
        active = [str(entry.get("name", "")).lower() for entry in prescription.patient.active_medications]
        allergies = [str(entry.get("substance", "")).lower() for entry in prescription.patient.allergies]
        for item in prescription.items:
            medication = item.medication.generic_name.lower()
            if medication == "ibuprofen" and "warfarin" in active:
                findings.append({"alert_type": "warfarin_nsaid_bleeding_risk", "title": "Ibuprofen may increase bleeding risk with warfarin", "source": "deterministic_rule"})
            if medication == "ibuprofen" and any("kidney" in entry for entry in diagnoses):
                findings.append({"alert_type": "ibuprofen_ckd_renal_risk", "title": "Ibuprofen may increase renal risk in chronic kidney disease", "source": "deterministic_rule"})
            if medication == "amoxicillin" and "amoxicillin" in allergies:
                findings.append({"alert_type": "amoxicillin_allergy_risk", "title": "Amoxicillin conflicts with recorded allergy", "source": "deterministic_rule"})
        return findings

    def _counterfactual_for_prescription(self, prescription) -> list[dict[str, object]]:
        current = self._deterministic_findings_for_prescription(prescription)
        current_types = {str(row["alert_type"]) for row in current}
        if not any(item.medication.generic_name.lower() == "ibuprofen" for item in prescription.items):
            return []
        class MedicationProxy:
            def __init__(self, name: str):
                self.generic_name = name
        class ItemProxy:
            def __init__(self, item):
                self.medication = MedicationProxy("Paracetamol" if item.medication.generic_name.lower() == "ibuprofen" else item.medication.generic_name)
        class PrescriptionProxy:
            pass
        proxy = PrescriptionProxy()
        proxy.patient = prescription.patient
        proxy.items = [ItemProxy(item) for item in prescription.items]
        candidate = self._deterministic_findings_for_prescription(proxy)
        candidate_types = {str(row["alert_type"]) for row in candidate}
        return [
            {
                "current_medication": "Ibuprofen",
                "candidate_alternative": "Paracetamol",
                "removed_findings": sorted(current_types - candidate_types),
                "remaining_findings": sorted(candidate_types),
                "explanation": "Candidate alternative for clinician review; deterministic re-evaluation is used, not a recommendation.",
                "limitations": [
                    "MedX does not prescribe medication; this prototype only compares deterministic safety findings for clinician review."
                ],
            }
        ]
