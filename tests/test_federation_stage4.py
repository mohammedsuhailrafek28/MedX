from __future__ import annotations

import asyncio
import json

from sqlalchemy import func
from sqlalchemy import select

from backend.app.db import get_session_factory
from backend.app.federation.contracts import DEFAULT_DETERMINISTIC_SEED
from backend.app.federation.contracts import SYNTHETIC_PROVENANCE
from backend.app.federation.contracts import WORKFLOW_PROVENANCE
from backend.app.federation.dataset import build_hospital_dataset
from backend.app.models.clinical import LocalLearningEvidence
from backend.app.models.clinical import NearMiss
from backend.app.models.clinical import PharmacistReview
from backend.app.models.federation import FederationClientResult
from backend.app.models.federation import FederationEvent
from backend.app.models.federation import FederationModelVersion
from backend.app.models.federation import FederationRound
from backend.app.repositories.federation import FederationRepository


async def _load_dataset_summaries(base_seed: int = DEFAULT_DETERMINISTIC_SEED):
    session_factory = get_session_factory()
    async with session_factory() as session:
        repository = FederationRepository(session)
        summaries = []
        for hospital in await repository.list_hospitals():
            evidence = await repository.list_hospital_evidence(hospital.id)
            dataset = build_hospital_dataset(hospital, evidence, base_seed=base_seed)
            if dataset.sample_count:
                summaries.append(dataset)
        return summaries


async def _load_federation_records():
    session_factory = get_session_factory()
    async with session_factory() as session:
        rounds = (await session.scalars(select(FederationRound).order_by(FederationRound.round_number.asc()))).all()
        clients = (
            await session.scalars(select(FederationClientResult).order_by(FederationClientResult.round_number.asc(), FederationClientResult.id.asc()))
        ).all()
        models = (await session.scalars(select(FederationModelVersion).order_by(FederationModelVersion.round_number.asc()))).all()
        events = (await session.scalars(select(FederationEvent).order_by(FederationEvent.created_at.asc(), FederationEvent.id.asc()))).all()
        return rounds, clients, models, events


async def _load_review_for_near_miss():
    session_factory = get_session_factory()
    async with session_factory() as session:
        review = await session.scalar(
            select(PharmacistReview)
            .join(PharmacistReview.prescription)
            .where(PharmacistReview.hospital_id == 1)
            .order_by(PharmacistReview.id.asc())
        )
        return review.id if review else 0


async def _count_hospital_evidence(hospital_id: int):
    session_factory = get_session_factory()
    async with session_factory() as session:
        return int(
            await session.scalar(select(func.count()).select_from(LocalLearningEvidence).where(LocalLearningEvidence.hospital_id == hospital_id))
            or 0
        )


async def _latest_near_miss():
    session_factory = get_session_factory()
    async with session_factory() as session:
        return await session.scalar(select(NearMiss).order_by(NearMiss.id.desc()))


def test_stage4b_datasets_are_scaled_deterministic_and_non_iid(clinical_env):
    datasets_a = asyncio.run(_load_dataset_summaries())
    datasets_b = asyncio.run(_load_dataset_summaries())
    assert len(datasets_a) == 3
    assert [dataset.hospital_code for dataset in datasets_a] == ["MEDX-ALG-003", "MEDX-CHN-001", "MEDX-REN-002"]

    counts = {dataset.hospital_code: dataset.sample_count for dataset in datasets_a}
    assert counts == {"MEDX-ALG-003": 123, "MEDX-CHN-001": 123, "MEDX-REN-002": 123}
    assert all(dataset.workflow_derived_count == 3 for dataset in datasets_a)
    assert all(dataset.synthetic_count == 120 for dataset in datasets_a)
    assert all(dataset.summary().train_count >= 100 for dataset in datasets_a)
    assert all(dataset.manifest_hash == paired.manifest_hash for dataset, paired in zip(datasets_a, datasets_b, strict=True))
    assert all(dataset.feature_names == datasets_a[0].feature_names for dataset in datasets_a)
    assert datasets_a[0].class_distribution != datasets_a[1].class_distribution
    assert datasets_a[1].class_distribution != datasets_a[2].class_distribution
    assert all(
        {record.provenance for record in dataset.records} == {WORKFLOW_PROVENANCE, SYNTHETIC_PROVENANCE}
        for dataset in datasets_a
    )


def test_stage4b_real_flower_run_persists_rounds_clients_and_metrics(clinical_client):
    client, env = clinical_client
    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}

    create_response = client.post(
        "/api/v1/federation/experiments",
        headers=headers,
        json={"name": "Stage 4B API Smoke", "scenario": "baseline", "configured_rounds": 2, "deterministic_seed": 20260807},
    )
    assert create_response.status_code == 200
    experiment_id = create_response.json()["id"]

    run_response = client.post(
        f"/api/v1/federation/experiments/{experiment_id}/run",
        headers=headers,
        json={"rounds": 2},
    )
    assert run_response.status_code == 200
    payload = run_response.json()
    assert payload["experiment"]["status"] == "COMPLETED"
    assert payload["experiment"]["current_round"] == 2
    assert payload["experiment"]["deterministic_seed"] == 20260807
    assert len(payload["datasets"]) == 3
    assert all(dataset["synthetic_count"] == 120 for dataset in payload["datasets"])
    assert len(payload["rounds"]) == 2
    assert len(payload["client_results"]) == 6
    assert len(payload["model_versions"]) == 2
    assert payload["final_model_weights_hash"]
    assert payload["final_artifact_hash"]
    assert payload["final_artifact_path"].endswith("round_2.pt")
    assert payload["macro_final_global_metrics"]["macro"]["f1"] >= 0.0
    for row in payload["rounds"]:
        assert row["model_weights_hash"]
        assert row["artifact_hash"]
        assert "macro_validation_metrics" in row["aggregated_metrics"]
        assert "weighted_validation_metrics" in row["aggregated_metrics"]
    for row in payload["client_results"]:
        assert row["workflow_derived_count"] == 3
        assert row["synthetic_count"] == 120
        assert row["dataset_manifest_hash"]
        assert row["evaluated_sample_count"] > 0
        assert "f1" in row["local_train_metrics"]
        assert "f1" in row["local_evaluation_metrics"]


def test_stage4b_reproducibility_short_runs_match_model_weights_hash(clinical_client):
    client, env = clinical_client
    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}
    results = []
    for name in ["Stage 4B Repro A", "Stage 4B Repro B"]:
        create_response = client.post(
            "/api/v1/federation/experiments",
            headers=headers,
            json={"name": name, "scenario": "baseline", "configured_rounds": 2, "deterministic_seed": 20260807},
        )
        experiment_id = create_response.json()["id"]
        run_response = client.post(
            f"/api/v1/federation/experiments/{experiment_id}/run",
            headers=headers,
            json={"rounds": 2},
        )
        assert run_response.status_code == 200
        results.append(run_response.json())
    assert results[0]["final_model_weights_hash"] == results[1]["final_model_weights_hash"]
    assert results[0]["datasets"] == results[1]["datasets"]
    assert results[0]["rounds"][0]["aggregated_metrics"] == results[1]["rounds"][0]["aggregated_metrics"]
    assert results[0]["rounds"][1]["aggregated_metrics"] == results[1]["rounds"][1]["aggregated_metrics"]


def test_stage4b_near_miss_becomes_workflow_evidence_and_not_raw_server_data(clinical_client):
    client, env = clinical_client
    review_id = asyncio.run(_load_review_for_near_miss())
    before_count = asyncio.run(_count_hospital_evidence(1))
    before_dataset = {dataset.hospital_code: dataset for dataset in asyncio.run(_load_dataset_summaries())}["MEDX-CHN-001"]

    create_response = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/near-misses",
        headers={"X-Pharmacist-Id": str(env["pharmacist_id"])},
        json={
            "hospital_id": 1,
            "patient_id": env["meera_id"],
            "prescription_id": 2,
            "pharmacist_review_id": review_id,
            "alert_id": None,
            "event_type": "stage4b_new_near_miss",
            "severity": "HIGH",
            "detection_source": "PHARMACIST_REVIEW",
            "description": "Stage 4B deterministic near-miss integration proof.",
            "potential_harm": "Would have caused an avoidable medication-risk escalation.",
            "prevented_action": "Pharmacist stopped dispensing before harm.",
            "contributing_factors": ["deterministic_proof", "nsaid"],
            "outcome_status": "HARM_PREVENTED",
            "learning_status": "PENDING",
        },
    )
    assert create_response.status_code == 200

    after_count = asyncio.run(_count_hospital_evidence(1))
    after_dataset = {dataset.hospital_code: dataset for dataset in asyncio.run(_load_dataset_summaries())}["MEDX-CHN-001"]
    latest_near_miss = asyncio.run(_latest_near_miss())
    assert latest_near_miss is not None
    assert after_count == before_count + 1
    assert after_dataset.workflow_derived_count == before_dataset.workflow_derived_count + 1
    assert after_dataset.manifest_hash != before_dataset.manifest_hash

    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}
    experiment = client.post(
        "/api/v1/federation/experiments",
        headers=headers,
        json={"name": "Stage 4B Workflow Proof", "scenario": "baseline", "configured_rounds": 1, "deterministic_seed": 20260807},
    ).json()
    run_payload = client.post(
        f"/api/v1/federation/experiments/{experiment['id']}/run",
        headers=headers,
        json={"rounds": 1},
    ).json()
    chn_client = next(row for row in run_payload["client_results"] if row["hospital_id"] == 1)
    assert chn_client["workflow_derived_count"] == after_dataset.workflow_derived_count

    rounds, clients, models, events = asyncio.run(_load_federation_records())
    persisted_blob = "\n".join(
        [json.dumps(round_row.aggregated_metrics, sort_keys=True) for round_row in rounds]
        + [
            json.dumps(client_row.local_train_metrics, sort_keys=True)
            + json.dumps(client_row.local_evaluation_metrics, sort_keys=True)
            + json.dumps(client_row.class_distribution_summary, sort_keys=True)
            for client_row in clients
        ]
        + [json.dumps(model.evaluation_metrics, sort_keys=True) for model in models]
        + [json.dumps(event.payload, sort_keys=True) for event in events]
    )
    assert latest_near_miss.description not in persisted_blob
    assert latest_near_miss.potential_harm not in persisted_blob
    assert "Meera Krishnan" not in persisted_blob
    assert "MRN-" not in persisted_blob
