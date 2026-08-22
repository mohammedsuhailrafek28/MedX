from __future__ import annotations

import asyncio
import json

from sqlalchemy import func
from sqlalchemy import select

from backend.app.db import get_session_factory
from backend.app.federation.contracts import FEATURE_SCHEMA_VERSION
from backend.app.models.clinical import LocalLearningEvidence
from backend.app.models.clinical import Patient
from backend.app.models.clinical import Stage8EvidenceLineage
from backend.app.models.clinical import User
from backend.app.models.federation import FederationClientResult
from backend.app.models.federation import FederationEvent
from backend.app.models.federation import FederationModelVersion
from backend.app.models.federation import FederationRound
from backend.app.models.sentinel import SentinelComparisonProof
from tests.test_clinical_workflow import create_prescription_with_item
from tests.test_clinical_workflow import doctor_headers
from tests.test_pharmacy_workflow import finalise_for_pharmacy
from tests.test_pharmacy_workflow import pharmacist_headers
from tests.test_pharmacy_workflow import queue_for
from tests.test_pharmacy_workflow import review_for_prescription


async def _stage8_seed_context() -> dict[str, object]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        users = {
            user.email: user
            for user in (
                await session.scalars(
                    select(User).where(
                        User.email.in_(
                            [
                                "anika.rao@medx-demo.local",
                                "priya.menon@medx-demo.local",
                                "rahul.verma@medx-demo.local",
                                "kavya.pillai@medx-demo.local",
                                "federation.admin@medx-demo.local",
                            ]
                        )
                    )
                )
            ).all()
        }
        patients = {
            patient.medical_record_number: patient
            for patient in (
                await session.scalars(
                    select(Patient).where(Patient.medical_record_number.in_(["MRN-MEDX-1001", "MRN-ALG-3004"]))
                )
            ).all()
        }
        return {
            "anika_id": users["anika.rao@medx-demo.local"].id,
            "priya_id": users["priya.menon@medx-demo.local"].id,
            "rahul_id": users["rahul.verma@medx-demo.local"].id,
            "kavya_id": users["kavya.pillai@medx-demo.local"].id,
            "admin_id": users["federation.admin@medx-demo.local"].id,
            "meera_id": patients["MRN-MEDX-1001"].id,
            "asha_id": patients["MRN-ALG-3004"].id,
            "chn_hospital_id": users["anika.rao@medx-demo.local"].hospital_id,
            "alg_hospital_id": users["rahul.verma@medx-demo.local"].hospital_id,
        }


async def _count_hospital_evidence(hospital_id: int) -> int:
    session_factory = get_session_factory()
    async with session_factory() as session:
        return int(
            await session.scalar(
                select(func.count()).select_from(LocalLearningEvidence).where(LocalLearningEvidence.hospital_id == hospital_id)
            )
            or 0
        )


async def _count_lineage() -> int:
    session_factory = get_session_factory()
    async with session_factory() as session:
        return int(await session.scalar(select(func.count()).select_from(Stage8EvidenceLineage)) or 0)


async def _lineage_for_near_miss(near_miss_id: int) -> Stage8EvidenceLineage | None:
    session_factory = get_session_factory()
    async with session_factory() as session:
        return await session.scalar(select(Stage8EvidenceLineage).where(Stage8EvidenceLineage.near_miss_id == near_miss_id))


async def _persisted_federation_blob() -> str:
    session_factory = get_session_factory()
    async with session_factory() as session:
        rounds = (await session.scalars(select(FederationRound))).all()
        clients = (await session.scalars(select(FederationClientResult))).all()
        models = (await session.scalars(select(FederationModelVersion))).all()
        events = (await session.scalars(select(FederationEvent))).all()
        return "\n".join(
            [json.dumps(row.aggregated_metrics, sort_keys=True) for row in rounds]
            + [
                json.dumps(row.local_train_metrics, sort_keys=True)
                + json.dumps(row.local_evaluation_metrics, sort_keys=True)
                + json.dumps(row.class_distribution_summary, sort_keys=True)
                for row in clients
            ]
            + [json.dumps(row.evaluation_metrics, sort_keys=True) for row in models]
            + [json.dumps(row.payload, sort_keys=True) for row in events]
        )


async def _proof_snapshot() -> list[tuple[int, str, str, str]]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        proofs = (await session.scalars(select(SentinelComparisonProof).order_by(SentinelComparisonProof.id))).all()
        return [
            (
                proof.id,
                proof.dataset_manifest_hash,
                proof.baseline_model_hash,
                proof.protected_model_hash,
            )
            for proof in proofs
        ]


async def _set_model_version_fields(model_version_id: int, **values: object) -> None:
    session_factory = get_session_factory()
    async with session_factory() as session:
        model = await session.get(FederationModelVersion, model_version_id)
        assert model is not None
        for key, value in values.items():
            setattr(model, key, value)
        await session.commit()


def _medication_id(client, doctor_id: int, generic_name: str) -> int:
    medications = client.get("/api/v1/clinical/medications", headers=doctor_headers(doctor_id))
    assert medications.status_code == 200
    return next(row["id"] for row in medications.json() if row["generic_name"] == generic_name)


def _create_meera_override_pharmacy_review(client, context: dict[str, object], ibuprofen_id: int) -> int:
    prescription_id, _item_id = create_prescription_with_item(
        client,
        int(context["anika_id"]),
        int(context["meera_id"]),
        {
            "medication_id": ibuprofen_id,
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Stage 8 near-miss proof order.",
        },
        notes="Stage 8 Hospital A override path.",
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(int(context["anika_id"])),
        json={"force_refresh": False},
    )
    assert review.status_code == 200
    assert {"warfarin_nsaid_bleeding_risk", "ibuprofen_ckd_renal_risk"} <= {
        alert["alert_type"] for alert in review.json()["alerts"]
    }
    for alert in review.json()["alerts"]:
        override = client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(int(context["anika_id"])),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "stage8_pharmacist_safety_net",
                "reason_text": "Stage 8 guided demo exposes pharmacist near-miss safety net.",
            },
        )
        assert override.status_code == 200
    finalise_for_pharmacy(client, int(context["anika_id"]), prescription_id)
    review_id = review_for_prescription(queue_for(client, int(context["priya_id"])), prescription_id)
    hold = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/hold",
        headers=pharmacist_headers(int(context["priya_id"])),
        json={"reason": "Hospital A near miss for Stage 8", "notes": "Held before dispensing.", "alert_id": None},
    )
    assert hold.status_code == 200
    return review_id


def _record_near_miss(client, context: dict[str, object], review_id: int):
    return client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/near-misses",
        headers=pharmacist_headers(int(context["priya_id"])),
        json={
            "hospital_id": int(context["chn_hospital_id"]),
            "patient_id": int(context["meera_id"]),
            "prescription_id": 0,
            "pharmacist_review_id": review_id,
            "alert_id": None,
            "event_type": "stage8_cross_hospital_near_miss",
            "severity": "HIGH",
            "detection_source": "PHARMACIST_REVIEW",
            "description": "Stage 8 CKD anticoagulant NSAID near miss.",
            "potential_harm": "Bleeding and renal injury could have occurred without pharmacy hold.",
            "prevented_action": "Ibuprofen was held before dispensing.",
            "contributing_factors": ["elderly", "ckd", "reduced_egfr", "anticoagulant", "nsaid"],
            "outcome_status": "HARM_PREVENTED",
            "learning_status": "PENDING",
        },
    )


def test_stage8_prototype_access_identity_and_cross_hospital_rejection(clinical_client):
    client, _env = clinical_client
    context = asyncio.run(_stage8_seed_context())

    access = client.get("/api/v1/clinical/prototype-access")
    assert access.status_code == 200
    payload = access.json()
    assert payload["prototype_label"] == "Prototype role access - production authentication is not implemented."
    hospitals = {hospital["code"]: hospital for hospital in payload["hospitals"]}
    assert {"MEDX-CHN-001", "MEDX-REN-002", "MEDX-ALG-003"} <= set(hospitals)
    assert {user["email"]: user["role"] for user in hospitals["MEDX-CHN-001"]["users"]}[
        "anika.rao@medx-demo.local"
    ] == "DOCTOR"
    assert {user["email"]: user["role"] for user in hospitals["MEDX-CHN-001"]["users"]}[
        "priya.menon@medx-demo.local"
    ] == "PHARMACIST"
    assert {user["email"]: user["role"] for user in hospitals["MEDX-ALG-003"]["users"]}[
        "rahul.verma@medx-demo.local"
    ] == "DOCTOR"

    rejected_patient = client.get(
        f"/api/v1/clinical/patients/{context['meera_id']}",
        headers=doctor_headers(int(context["rahul_id"])),
    )
    assert rejected_patient.status_code == 403
    rejected_prescription = client.post(
        "/api/v1/clinical/prescriptions",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"patient_id": int(context["meera_id"]), "clinical_notes": "Cross-hospital attempt"},
    )
    assert rejected_prescription.status_code == 403


def test_stage8_near_miss_creates_idempotent_privacy_safe_local_evidence(clinical_client):
    client, _env = clinical_client
    context = asyncio.run(_stage8_seed_context())
    ibuprofen_id = _medication_id(client, int(context["anika_id"]), "Ibuprofen")
    before_evidence = asyncio.run(_count_hospital_evidence(int(context["chn_hospital_id"])))
    before_lineage = asyncio.run(_count_lineage())

    review_id = _create_meera_override_pharmacy_review(client, context, ibuprofen_id)
    first = _record_near_miss(client, context, review_id)
    assert first.status_code == 200
    near_miss = first.json()
    second = _record_near_miss(client, context, review_id)
    assert second.status_code == 200
    assert second.json()["id"] == near_miss["id"]

    after_evidence = asyncio.run(_count_hospital_evidence(int(context["chn_hospital_id"])))
    after_lineage = asyncio.run(_count_lineage())
    lineage = asyncio.run(_lineage_for_near_miss(int(near_miss["id"])))
    assert after_evidence == before_evidence + 1
    assert after_lineage == before_lineage + 1
    assert lineage is not None
    assert lineage.state == "RECORDED_LOCAL"
    assert lineage.audit_correlation_id == f"rx_{near_miss['prescription_id']}_pharmacy_{review_id}"

    evidence = client.get("/api/v1/clinical/learning/local-evidence", headers=pharmacist_headers(int(context["priya_id"])))
    assert evidence.status_code == 200
    latest = next(row for row in evidence.json() if row["source_id"] == near_miss["id"])
    assert latest["source_type"] == "NEAR_MISS"
    assert latest["near_miss_label"] is True
    assert {"ckd", "anticoagulant", "nsaid"} <= set(latest["risk_features"])
    serialized = json.dumps(latest)
    assert "Meera Krishnan" not in serialized
    assert "MRN-" not in serialized

    lineage_response = client.get(
        "/api/v1/federation/evidence-lineage?hospital_code=MEDX-CHN-001",
        headers={"X-Federation-Admin-Id": str(context["admin_id"])},
    )
    assert lineage_response.status_code == 200
    lineage_payload = next(row for row in lineage_response.json() if row["near_miss_id"] == near_miss["id"])
    assert lineage_payload["patient_identifiers_excluded"] is True
    assert lineage_payload["privacy_label"].startswith("Hospital-local")
    assert "Meera Krishnan" not in json.dumps(lineage_payload)
    assert "MRN-" not in json.dumps(lineage_payload)


def test_stage8_federation_lineage_inference_and_sentinel_proof_separation(clinical_client):
    client, _env = clinical_client
    context = asyncio.run(_stage8_seed_context())
    ibuprofen_id = _medication_id(client, int(context["anika_id"]), "Ibuprofen")
    asha_ibuprofen_id = _medication_id(client, int(context["rahul_id"]), "Ibuprofen")
    paracetamol_id = _medication_id(client, int(context["rahul_id"]), "Paracetamol")
    review_id = _create_meera_override_pharmacy_review(client, context, ibuprofen_id)
    near_miss = _record_near_miss(client, context, review_id).json()
    proof_before = asyncio.run(_proof_snapshot())
    blob_before = asyncio.run(_persisted_federation_blob())

    admin_headers = {"X-Federation-Admin-Id": str(context["admin_id"])}
    experiment = client.post(
        "/api/v1/federation/experiments",
        headers=admin_headers,
        json={
            "name": "Stage 8 Cross-Hospital Learning Test",
            "scenario": "baseline",
            "configured_rounds": 1,
            "deterministic_seed": 20260807,
        },
    )
    assert experiment.status_code == 200
    experiment_id = experiment.json()["id"]
    run = client.post(
        f"/api/v1/federation/experiments/{experiment_id}/run",
        headers=admin_headers,
        json={"rounds": 1, "sentinel_enabled": True},
    )
    assert run.status_code == 200
    run_payload = run.json()
    assert run_payload["experiment"]["status"] == "COMPLETED"
    assert run_payload["model_versions"]
    model_version = run_payload["model_versions"][-1]
    chn_dataset = next(row for row in run_payload["datasets"] if row["hospital_code"] == "MEDX-CHN-001")
    chn_client = next(row for row in run_payload["client_results"] if row["hospital_id"] == int(context["chn_hospital_id"]))
    assert chn_dataset["workflow_derived_count"] >= 4
    assert chn_client["dataset_manifest_hash"] == chn_dataset["dataset_manifest_hash"]

    lineage_response = client.get(
        "/api/v1/federation/evidence-lineage?hospital_code=MEDX-CHN-001",
        headers=admin_headers,
    )
    assert lineage_response.status_code == 200
    lineage = next(row for row in lineage_response.json() if row["near_miss_id"] == near_miss["id"])
    assert lineage["state"] == "MODEL_VERSION_AVAILABLE"
    assert lineage["dataset_manifest_hash"] == chn_dataset["dataset_manifest_hash"]
    assert lineage["federation_experiment_id"] == experiment_id
    assert lineage["client_result_id"] == chn_client["id"]
    assert lineage["model_version_id"] == model_version["id"]
    assert lineage["model_weights_hash"] == model_version["model_weights_hash"]

    asha_prescription_id, asha_item_id = create_prescription_with_item(
        client,
        int(context["rahul_id"]),
        int(context["asha_id"]),
        {
            "medication_id": asha_ibuprofen_id,
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Stage 8 Hospital B similar-pattern order.",
        },
        notes="Stage 8 Hospital B local inference case.",
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{asha_prescription_id}/review",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"force_refresh": False},
    )
    assert review.status_code == 200
    deterministic_types = {alert["alert_type"] for alert in review.json()["alerts"]}
    assert {"warfarin_nsaid_bleeding_risk", "ibuprofen_ckd_renal_risk"} <= deterministic_types

    inference = client.post(
        "/api/v1/federation/local-inference",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"prescription_id": asha_prescription_id, "model_version_id": model_version["id"]},
    )
    assert inference.status_code == 200
    signal = inference.json()
    assert signal["prototype_label"] == "Prototype federated risk signal. Not a clinically validated probability."
    assert signal["receiving_hospital"]["code"] == "MEDX-ALG-003"
    assert 0.0 <= signal["prototype_model_score"] <= 1.0
    assert signal["signal_band"] in {
        "low supporting signal",
        "moderate supporting signal",
        "elevated supporting signal",
    }
    assert signal["model_provenance"]["experiment_id"] == experiment_id
    assert signal["lineage_summary"]["included_evidence_count"] >= 1
    assert {"warfarin_nsaid_bleeding_risk", "ibuprofen_ckd_renal_risk"} <= {
        finding["alert_type"] for finding in signal["deterministic_safety_findings"]
    }
    assert signal["counterfactual_results"]
    assert "ibuprofen_ckd_renal_risk" in signal["counterfactual_results"][0]["removed_findings"]
    assert "MedX does not prescribe medication" in signal["counterfactual_results"][0]["limitations"][0]

    counterfactuals = client.get(
        f"/api/v1/clinical/prescriptions/{asha_prescription_id}/counterfactuals",
        headers=doctor_headers(int(context["rahul_id"])),
    )
    assert counterfactuals.status_code == 200
    candidate = counterfactuals.json()[0]
    assert candidate["candidate_alternative"] == "Paracetamol"
    assert candidate["prescription_item_id"] == asha_item_id
    assert {"warfarin_nsaid_bleeding_risk", "ibuprofen_ckd_renal_risk"} <= set(candidate["removed_findings"])

    update = client.patch(
        f"/api/v1/clinical/prescriptions/{asha_prescription_id}/items/{asha_item_id}",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"medication_id": paracetamol_id, "instructions": "Stage 8 counterfactual candidate applied."},
    )
    assert update.status_code == 200
    clean_review = client.post(
        f"/api/v1/clinical/prescriptions/{asha_prescription_id}/review",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"force_refresh": False},
    )
    assert clean_review.status_code == 200
    assert {
        "warfarin_nsaid_bleeding_risk",
        "ibuprofen_ckd_renal_risk",
    }.isdisjoint({alert["alert_type"] for alert in clean_review.json()["alerts"]})

    original_artifact_hash = model_version["artifact_hash"]
    awaitable = _set_model_version_fields(model_version["id"], artifact_hash="bad_hash")
    asyncio.run(awaitable)
    bad_hash = client.post(
        "/api/v1/federation/local-inference",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"prescription_id": asha_prescription_id, "model_version_id": model_version["id"]},
    )
    assert bad_hash.status_code == 409
    assert "hash validation failed" in bad_hash.json()["detail"]

    asyncio.run(_set_model_version_fields(model_version["id"], artifact_hash=original_artifact_hash, schema_version="bad_schema"))
    bad_schema = client.post(
        "/api/v1/federation/local-inference",
        headers=doctor_headers(int(context["rahul_id"])),
        json={"prescription_id": asha_prescription_id, "model_version_id": model_version["id"]},
    )
    assert bad_schema.status_code == 409
    assert FEATURE_SCHEMA_VERSION in bad_schema.json()["detail"]
    asyncio.run(_set_model_version_fields(model_version["id"], schema_version=FEATURE_SCHEMA_VERSION))

    blob_after = asyncio.run(_persisted_federation_blob())
    assert "Meera Krishnan" not in blob_after
    assert "MRN-" not in blob_after
    assert "Stage 8 CKD anticoagulant NSAID near miss." not in blob_after.replace(blob_before, "")
    assert asyncio.run(_proof_snapshot()) == proof_before


def test_stage82_counterfactual_targets_correct_item_in_multi_item_prescription(clinical_client):
    client, _env = clinical_client
    context = asyncio.run(_stage8_seed_context())
    amoxicillin_id = _medication_id(client, int(context["rahul_id"]), "Amoxicillin")
    asha_ibuprofen_id = _medication_id(client, int(context["rahul_id"]), "Ibuprofen")

    prescription_id, unrelated_item_id = create_prescription_with_item(
        client,
        int(context["rahul_id"]),
        int(context["asha_id"]),
        {
            "medication_id": amoxicillin_id,
            "dose": "500",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Stage 8.2 unrelated item ordered before ibuprofen.",
        },
        notes="Stage 8.2 multi-item counterfactual targeting case.",
    )
    ibuprofen_item = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items",
        headers=doctor_headers(int(context["rahul_id"])),
        json={
            "medication_id": asha_ibuprofen_id,
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Stage 8.2 Hospital B similar-pattern order.",
        },
    )
    assert ibuprofen_item.status_code == 200
    ibuprofen_item_id = ibuprofen_item.json()["id"]
    assert ibuprofen_item_id != unrelated_item_id

    counterfactuals = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/counterfactuals",
        headers=doctor_headers(int(context["rahul_id"])),
    )
    assert counterfactuals.status_code == 200
    candidate = next(row for row in counterfactuals.json() if row["candidate_alternative"] == "Paracetamol")
    assert candidate["prescription_item_id"] == ibuprofen_item_id
    assert candidate["prescription_item_id"] != unrelated_item_id


def test_stage82_public_api_journey_surfaces_demo_proof_contract(clinical_client):
    client, _env = clinical_client
    access = client.get("/api/v1/clinical/prototype-access")
    assert access.status_code == 200
    hospitals = {hospital["code"]: hospital for hospital in access.json()["hospitals"]}
    chn = hospitals["MEDX-CHN-001"]
    anika_id = next(user["id"] for user in chn["users"] if user["email"] == "anika.rao@medx-demo.local")
    priya_id = next(user["id"] for user in chn["users"] if user["email"] == "priya.menon@medx-demo.local")

    patients = client.get("/api/v1/clinical/patients", headers=doctor_headers(anika_id))
    assert patients.status_code == 200
    meera_id = next(patient["id"] for patient in patients.json() if patient["name"] == "Meera Krishnan")
    patient_detail = client.get(f"/api/v1/clinical/patients/{meera_id}", headers=doctor_headers(anika_id))
    assert patient_detail.status_code == 200
    meera = patient_detail.json()
    assert meera["hospital"]["code"] == "MEDX-CHN-001"
    assert meera["diagnoses"]
    assert meera["allergies"]
    assert any(entry["name"] == "Warfarin" for entry in meera["active_medications"])
    assert any(entry["name"] == "eGFR" for entry in meera["relevant_labs"])
    assert "existing_prescriptions" in meera

    ibuprofen_id = _medication_id(client, anika_id, "Ibuprofen")
    prescription_id, _item_id = create_prescription_with_item(
        client,
        anika_id,
        meera_id,
        {
            "medication_id": ibuprofen_id,
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Stage 8.2 guided public API review target.",
        },
        notes="Stage 8.2 guided reviewable Meera ibuprofen prescription",
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(anika_id),
        json={"force_refresh": True},
    )
    assert review.status_code == 200
    review_payload = review.json()
    assert review_payload["run_id"].startswith(f"run_rx_{prescription_id}_")
    assert review_payload["agent_sequence"] == [
        "initial_safety_agent",
        "context_agent",
        "learning_agent",
        "final_safety_agent",
        "explainability_agent",
    ]
    alert_types = {alert["alert_type"] for alert in review_payload["alerts"]}
    assert {"warfarin_nsaid_bleeding_risk", "ibuprofen_ckd_renal_risk", "missing_recent_renal_confirmation"} <= alert_types
    assert review_payload["evidence_summary"]["evidence_type"] == "simulated_federated_prototype"
    assert "Detected:" in review_payload["explanation"]

    trace = client.get(
        f"/api/v1/clinical/agent-runs/{review_payload['run_id']}",
        headers=doctor_headers(anika_id),
    )
    assert trace.status_code == 200
    trace_payload = trace.json()
    assert trace_payload["prescription_id"] == prescription_id
    assert [event["agent_name"] for event in trace_payload["events"]] == [
        "agent_orchestrator",
        "initial_safety_agent",
        "context_agent",
        "learning_agent",
        "final_safety_agent",
        "explainability_agent",
        "agent_orchestrator",
    ]

    counterfactuals = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/counterfactuals",
        headers=doctor_headers(anika_id),
    )
    assert counterfactuals.status_code == 200
    candidate = next(row for row in counterfactuals.json() if row["candidate_alternative"] == "Paracetamol")
    assert {"warfarin_nsaid_bleeding_risk", "ibuprofen_ckd_renal_risk"} <= set(candidate["removed_findings"])

    for alert in review_payload["alerts"]:
        override = client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(anika_id),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "stage8_2_guided_override",
                "reason_text": "Stage 8.2 public API test records a meaningful doctor override before pharmacy handoff.",
            },
        )
        assert override.status_code == 200
    finalised = finalise_for_pharmacy(client, anika_id, prescription_id)
    assert finalised["status"] == "FINALISED"

    queue = queue_for(client, priya_id)
    queue_item = next(item for item in queue.queue if item.prescription_id == prescription_id)
    assert queue_item.priority == "HIGH"
    assert any("Ibuprofen" in medication for medication in queue_item.medications)

    detail = client.get(
        f"/api/v1/clinical/pharmacy/reviews/{queue_item.review_id}",
        headers=pharmacist_headers(priya_id),
    )
    assert detail.status_code == 200
    detail_payload = detail.json()
    assert detail_payload["patient"]["name"] == "Meera Krishnan"
    assert detail_payload["agent_run"]["run_id"] == review_payload["run_id"]
    assert len(detail_payload["doctor_overrides"]) == len(review_payload["alerts"])
    assert "meaningful doctor override" in detail_payload["doctor_overrides"][0]["reason_text"]

    hold = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{queue_item.review_id}/hold",
        headers=pharmacist_headers(priya_id),
        json={"reason": "Stage 8.2 held overridden ibuprofen risk.", "notes": "Held before dispensing.", "alert_id": review_payload["alerts"][0]["id"]},
    )
    assert hold.status_code == 200
    intervention = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{queue_item.review_id}/interventions",
        headers=pharmacist_headers(priya_id),
        json={
            "pharmacist_review_id": queue_item.review_id,
            "prescription_id": prescription_id,
            "alert_id": review_payload["alerts"][0]["id"],
            "intervention_type": "RENAL_ADJUSTMENT",
            "severity": "HIGH",
            "reason_code": "ckd_warfarin_ibuprofen_hold",
            "description": "Held overridden ibuprofen order for CKD patient taking warfarin.",
            "recommended_change": "Request clinician reassessment and consider safer alternative.",
            "doctor_contacted": True,
            "accepted_by_doctor": None,
        },
    )
    assert intervention.status_code == 200
