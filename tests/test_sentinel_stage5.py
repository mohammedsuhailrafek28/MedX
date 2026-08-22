from __future__ import annotations

import asyncio
import json

import numpy as np
import pytest
from sqlalchemy import func, select

from backend.app.db import get_session_factory
from backend.app.federation.contracts import FEATURE_SCHEMA_VERSION
from backend.app.federation.dataset import build_hospital_dataset
from backend.app.federation.model import create_model
from backend.app.federation.model import get_parameters
from backend.app.federation.model import hash_parameters
from backend.app.models.sentinel import HospitalTrustState
from backend.app.models.sentinel import SentinelComparisonProof
from backend.app.models.sentinel import SentinelClientAssessment
from backend.app.models.sentinel import SentinelEvent
from backend.app.models.sentinel import SentinelRun
from backend.app.models.sentinel import SentinelSiteAssessment
from backend.app.repositories.federation import FederationRepository
from backend.app.sentinel.contracts import SentinelUpdateEnvelope
from backend.app.sentinel.integrity_agent import IntegrityAgent
from backend.app.sentinel.site_safety_agent import SiteSafetyAgent
from backend.app.sentinel.policy import default_policy
from scripts.demo_readiness import validate_manifest_payload
from scripts.demo_readiness import validate_reset_database_path


async def _first_dataset():
    session_factory = get_session_factory()
    async with session_factory() as session:
        repository = FederationRepository(session)
        hospital = (await repository.list_hospitals())[0]
        evidence = await repository.list_hospital_evidence(hospital.id)
        return build_hospital_dataset(hospital, evidence, base_seed=20260807)


async def _load_sentinel_records():
    session_factory = get_session_factory()
    async with session_factory() as session:
        runs = (await session.scalars(select(SentinelRun).order_by(SentinelRun.id.asc()))).all()
        clients = (await session.scalars(select(SentinelClientAssessment).order_by(SentinelClientAssessment.id.asc()))).all()
        sites = (await session.scalars(select(SentinelSiteAssessment).order_by(SentinelSiteAssessment.id.asc()))).all()
        events = (await session.scalars(select(SentinelEvent).order_by(SentinelEvent.id.asc()))).all()
        trust = (await session.scalars(select(HospitalTrustState).order_by(HospitalTrustState.hospital_id.asc()))).all()
        return runs, clients, sites, events, trust


def _valid_envelope() -> SentinelUpdateEnvelope:
    dataset = asyncio.run(_first_dataset())
    previous = get_parameters(create_model(20260807))
    current = [array + 0.01 for array in previous]
    return SentinelUpdateEnvelope(
        hospital_id=dataset.hospital_id,
        hospital_code=dataset.hospital_code,
        round_number=1,
        feature_schema_version=FEATURE_SCHEMA_VERSION,
        dataset_manifest_hash=dataset.manifest_hash,
        expected_manifest_hash=dataset.manifest_hash,
        sample_count=dataset.sample_count,
        workflow_derived_count=dataset.workflow_derived_count,
        synthetic_count=dataset.synthetic_count,
        positive_rate=dataset.positive_rate,
        missing_evidence_rate=dataset.missing_evidence_rate,
        class_distribution=dataset.class_distribution,
        local_metrics={"loss": 0.5, "accuracy": 0.8, "precision": 0.8, "recall": 0.8, "f1": 0.8, "abstention_recall": 0.8, "false_negative_count": 1.0},
        training_duration_seconds=0.1,
        execution_status="COMPLETED",
        parameter_hash=hash_parameters(current),
        update_norm=0.1,
        parameters=current,
        previous_parameters=previous,
    )


def test_sentinel_integrity_accepts_valid_and_quarantines_bad_updates(clinical_env):
    agent = IntegrityAgent()
    valid = _valid_envelope()
    accepted = agent.assess(valid)
    assert accepted.passed
    assert accepted.status == "PASSED"

    bad_schema = _valid_envelope()
    bad_schema.feature_schema_version = "wrong-schema"
    assert "schema_mismatch" in agent.assess(bad_schema).flags

    non_finite = _valid_envelope()
    non_finite.parameters[0] = non_finite.parameters[0].copy()
    non_finite.parameters[0].reshape(-1)[0] = np.nan
    non_finite.parameter_hash = hash_parameters(non_finite.parameters)
    decision = agent.assess(non_finite)
    assert not decision.passed
    assert "non_finite_parameters" in decision.flags


def test_sentinel_site_safety_derives_ren_style_local_fallback():
    decision = SiteSafetyAgent().assess(
        hospital_id=2,
        hospital_code="MEDX-REN-002",
        round_number=3,
        round0_metrics={"recall": 0.1429, "f1": 0.2, "false_negative_count": 6.0},
        isolated_local_metrics={"recall": 0.7143, "f1": 0.625, "false_negative_count": 2.0},
        previous_global_metrics={"recall": 0.6526, "f1": 0.5894, "false_negative_count": 8.0},
        current_global_metrics={"recall": 0.5714, "f1": 0.6154, "false_negative_count": 3.0},
        policy=default_policy(),
    )
    assert decision.deployment_recommendation.value == "ABSTAIN_TO_LOCAL_FALLBACK"
    assert "site_specific_recall_regression_vs_local" in decision.flags
    assert decision.metric_deltas["recall_vs_isolated_local"] < 0


def test_sentinel_site_safety_allows_equal_low_recall_without_regression():
    decision = SiteSafetyAgent().assess(
        hospital_id=3,
        hospital_code="MEDX-ALG-003",
        round_number=3,
        round0_metrics={"recall": 0.4794, "f1": 0.452, "false_negative_count": 12.0},
        isolated_local_metrics={"recall": 0.4794, "f1": 0.452, "false_negative_count": 12.0},
        previous_global_metrics={"recall": 0.4794, "f1": 0.452, "false_negative_count": 12.0},
        current_global_metrics={"recall": 0.4794, "f1": 0.452, "false_negative_count": 12.0},
        policy=default_policy(),
    )
    assert decision.deployment_recommendation.value == "ALLOW"
    assert decision.flags == []
    assert decision.metric_deltas["false_negative_delta_vs_isolated_local"] == 0


def test_sentinel_baseline_api_accepts_clean_updates_and_flags_site_safety(clinical_client):
    client, env = clinical_client
    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}
    response = client.post(
        "/api/v1/sentinel/experiments/compare",
        headers=headers,
        json={"name": "Stage 5 Baseline API", "scenario": "baseline", "rounds": 1, "seed": 20260807},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["baseline_model_hash"] == payload["protected_model_hash"]
    assert all(action["action"] == "ACCEPT" for action in payload["client_actions"])
    ren_site = next(row for row in payload["site_safety_recommendations"] if row["hospital_id"] == 2)
    assert ren_site["recommendation"] == "ABSTAIN_TO_LOCAL_FALLBACK"

    runs, clients, sites, events, trust = asyncio.run(_load_sentinel_records())
    assert runs
    assert len(clients) >= 3
    assert len(sites) >= 3
    assert trust
    sequence = [event.event_type for event in events]
    assert "UPDATE_RECEIVED" in sequence
    assert "INTEGRITY_ASSESSED" in sequence
    assert "TRUST_ASSESSED" in sequence
    assert "AGGREGATION_ACTION_APPLIED" in sequence
    assert "SITE_SAFETY_ASSESSED" in sequence
    assert "TRUST_HISTORY_UPDATED" in sequence


def test_sentinel_noisy_and_poisoning_actions_change_real_flower_aggregation(clinical_client):
    client, env = clinical_client
    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}

    noisy = client.post(
        "/api/v1/sentinel/experiments/compare",
        headers=headers,
        json={"name": "Stage 5 Noisy API", "scenario": "noisy", "rounds": 1, "seed": 20260807},
    )
    assert noisy.status_code == 200
    noisy_payload = noisy.json()
    assert any(action["action"] == "DOWNWEIGHT" for action in noisy_payload["client_actions"])
    assert noisy_payload["baseline_model_hash"] != noisy_payload["protected_model_hash"]

    poisoned = client.post(
        "/api/v1/sentinel/experiments/compare",
        headers=headers,
        json={"name": "Stage 5 Poison API", "scenario": "poisoning", "rounds": 1, "seed": 20260807},
    )
    assert poisoned.status_code == 200
    poison_payload = poisoned.json()
    ren_action = next(action for action in poison_payload["client_actions"] if action["hospital_id"] == 2)
    assert ren_action["action"] == "QUARANTINE"
    assert ren_action["effective_weight"] == 0
    assert poison_payload["baseline_model_hash"] != poison_payload["protected_model_hash"]
    assert poison_payload["false_negative_comparison"]["sentinel"] <= poison_payload["false_negative_comparison"]["baseline"]


def test_sentinel_trace_api_and_persistence_omit_raw_records(clinical_client):
    client, env = clinical_client
    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}
    create_trace = client.post(
        "/api/v1/sentinel/experiments/compare",
        headers=headers,
        json={"name": "Stage 5 Trace API", "scenario": "baseline", "rounds": 1, "seed": 20260807},
    )
    assert create_trace.status_code == 200
    response = client.get("/api/v1/sentinel/runs", headers=headers)
    assert response.status_code == 200
    run_id = response.json()[0]["id"]
    detail = client.get(f"/api/v1/sentinel/runs/{run_id}", headers=headers)
    assert detail.status_code == 200
    events = client.get(f"/api/v1/sentinel/runs/{run_id}/events", headers=headers)
    assert events.status_code == 200
    clients = client.get(f"/api/v1/sentinel/runs/{run_id}/client-assessments", headers=headers)
    sites = client.get(f"/api/v1/sentinel/runs/{run_id}/site-assessments", headers=headers)
    trust = client.get("/api/v1/sentinel/hospitals/trust", headers=headers)
    assert clients.status_code == 200
    assert sites.status_code == 200
    assert trust.status_code == 200

    runs, persisted_clients, persisted_sites, persisted_events, persisted_trust = asyncio.run(_load_sentinel_records())
    persisted_blob = json.dumps(
        {
            "runs": [run.safe_round_outcome for run in runs],
            "clients": [row.signal_summaries for row in persisted_clients],
            "sites": [row.metric_deltas for row in persisted_sites],
            "events": [row.structured_evidence for row in persisted_events],
            "trust": [row.recent_signal_summary for row in persisted_trust],
        },
        sort_keys=True,
    )
    assert "Meera Krishnan" not in persisted_blob
    assert "MRN-" not in persisted_blob
    assert "Stage 4B deterministic near-miss integration proof" not in persisted_blob


def test_stage7_comparison_proof_pairs_matching_experiments_and_replay_is_read_only(clinical_client):
    client, env = clinical_client
    headers = {"X-Federation-Admin-Id": str(env["federation_admin_id"])}
    compare = client.post(
        "/api/v1/sentinel/experiments/compare",
        headers=headers,
        json={"scenario": "poisoning", "rounds": 3, "seed": 20260807, "name": "Stage 7 proof pairing test"},
    )
    assert compare.status_code == 200
    proofs = client.get("/api/v1/sentinel/proofs", headers=headers)
    assert proofs.status_code == 200
    proof = proofs.json()[0]
    assert proof["verification_status"] == "VERIFIED"
    assert proof["scenario"] == "poisoning"
    assert proof["deterministic_seed"] == 20260807
    assert proof["round_count"] == 3
    assert proof["baseline_experiment_id"] == compare.json()["baseline_experiment_id"]
    assert proof["sentinel_experiment_id"] == compare.json()["sentinel_experiment_id"]
    assert proof["sentinel_run_id"] == compare.json()["sentinel_run_id"]
    assert proof["verification_summary"]["dataset_manifest_match"] is True
    assert proof["verification_summary"]["seed_match"] is True

    async def counts():
        runs, persisted_clients, persisted_sites, persisted_events, persisted_trust = await _load_sentinel_records()
        async with get_session_factory()() as session:
            proof_count = (await session.execute(select(func.count(SentinelComparisonProof.id)))).scalar_one()
        return len(runs), len(persisted_clients), len(persisted_sites), len(persisted_events), len(persisted_trust), proof_count

    before = asyncio.run(counts())
    replay = client.get(f"/api/v1/sentinel/proofs/{proof['id']}/replay", headers=headers)
    after = asyncio.run(counts())
    assert replay.status_code == 200
    assert replay.json()["label"] == "Replay of verified persisted run"
    assert before == after


def test_stage7_manifest_and_safe_reset_validation():
    validate_manifest_payload(
        {
            "git_commit": "abc",
            "migration_revision": "0014_add_sentinel_comparison_proofs",
            "scenario": "poisoning",
            "seed": 20260807,
            "baseline_experiment_id": 1,
            "sentinel_experiment_id": 2,
            "sentinel_run_id": 3,
        }
    )
    with pytest.raises(ValueError):
        validate_manifest_payload({"git_commit": "abc", "scenario": "poisoning", "sentinel_run_id": 1, "raw": "Meera"})
    with pytest.raises(ValueError):
        validate_reset_database_path(".")
    with pytest.raises(ValueError):
        validate_reset_database_path(str(__import__("pathlib").Path.home()))
    assert validate_reset_database_path("demo-safe.sqlite3").name == "demo-safe.sqlite3"
