from __future__ import annotations

from backend.app.agents.federated import FederatedEvidenceAgent
from backend.app.agents.safety_agent import SafetyAgent
from backend.app.schemas.clinical import AgentRunSummary
from backend.app.schemas.clinical import ClinicalAlertRead
from backend.app.schemas.clinical import MedicationSummaryRead
from backend.app.schemas.clinical import PatientDetailRead
from backend.app.schemas.clinical import PatientSummaryRead
from backend.app.schemas.clinical import PrescriptionRead


def doctor_headers(doctor_id: int) -> dict[str, str]:
    return {"X-Doctor-Id": str(doctor_id)}


def create_prescription_with_item(client, doctor_id: int, patient_id: int, item_payload: dict[str, object], *, notes: str = ""):
    prescription_response = client.post(
        "/api/v1/clinical/prescriptions",
        headers=doctor_headers(doctor_id),
        json={"patient_id": patient_id, "clinical_notes": notes},
    )
    assert prescription_response.status_code == 200
    prescription = prescription_response.json()

    item_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription['id']}/items",
        headers=doctor_headers(doctor_id),
        json=item_payload,
    )
    assert item_response.status_code == 200
    return prescription["id"], item_response.json()["id"]


def test_patient_listing_detail_and_medication_catalogue(clinical_client):
    client, env = clinical_client
    patients_response = client.get("/api/v1/clinical/patients", headers=doctor_headers(env["doctor_id"]))
    detail_response = client.get(
        f"/api/v1/clinical/patients/{env['meera_id']}", headers=doctor_headers(env["doctor_id"])
    )
    medications_response = client.get("/api/v1/clinical/medications", headers=doctor_headers(env["doctor_id"]))

    assert patients_response.status_code == 200
    patients = [PatientSummaryRead.model_validate(item) for item in patients_response.json()]
    assert {patient.name for patient in patients} >= {"Meera Krishnan", "Arjun Patel"}

    assert detail_response.status_code == 200
    patient = PatientDetailRead.model_validate(detail_response.json())
    assert patient.name == "Meera Krishnan"
    assert patient.prototype_label.startswith("Synthetic patient detail")

    assert medications_response.status_code == 200
    medications = [MedicationSummaryRead.model_validate(item) for item in medications_response.json()]
    assert {med.generic_name for med in medications} >= {"Ibuprofen", "Paracetamol", "Amoxicillin"}


def test_prescription_creation_and_item_editing(clinical_client):
    client, env = clinical_client
    prescription_id, item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Twice daily",
            "duration": "3 days",
            "route": "Oral",
            "instructions": "Prototype pain relief order.",
        },
        notes="API schema validation flow",
    )

    patch_response = client.patch(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items/{item_id}",
        headers=doctor_headers(env["doctor_id"]),
        json={"duration": "5 days"},
    )
    get_response = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}", headers=doctor_headers(env["doctor_id"])
    )

    assert patch_response.status_code == 200
    assert patch_response.json()["duration"] == "5 days"
    prescription = PrescriptionRead.model_validate(get_response.json())
    assert prescription.items[0].duration == "5 days"
    assert prescription.status.value == "DRAFT"


def test_deterministic_review_detects_warfarin_ckd_and_missing_evidence(clinical_client):
    client, env = clinical_client
    prescription_id, item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["meera_id"],
        {
            "medication_id": env["ibuprofen_id"],
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Prototype review target.",
        },
        notes="Deterministic review target",
    )

    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    alerts_response = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/alerts", headers=doctor_headers(env["doctor_id"])
    )
    run_detail = client.get(
        f"/api/v1/clinical/agent-runs/{review_response.json()['run_id']}", headers=doctor_headers(env["doctor_id"])
    )

    assert item_id > 0
    assert review_response.status_code == 200
    review = AgentRunSummary.model_validate(review_response.json())
    titles = {alert.title for alert in review.alerts}
    assert "Ibuprofen may increase bleeding risk with warfarin" in titles
    assert "Ibuprofen may increase renal risk in chronic kidney disease" in titles
    assert "Recent renal confirmation is missing" in titles
    assert review.finalisation_blocked is True
    assert "Detected:" in review.explanation
    assert "Missing evidence:" in review.explanation
    assert review.evidence_summary["evidence_type"] == "simulated_federated_prototype"
    assert "requires clinician review" in review.prototype_label.lower()

    assert alerts_response.status_code == 200
    alerts = [ClinicalAlertRead.model_validate(item) for item in alerts_response.json()]
    assert any(alert.recommendation == "REQUEST_INFORMATION" for alert in alerts)
    assert any(alert.is_blocking for alert in alerts)

    assert run_detail.status_code == 200
    event_agents = [event["agent_name"] for event in run_detail.json()["events"]]
    assert event_agents == [
        "agent_orchestrator",
        "initial_safety_agent",
        "context_agent",
        "learning_agent",
        "final_safety_agent",
        "explainability_agent",
        "agent_orchestrator",
    ]


def test_amoxicillin_allergy_detection(clinical_client):
    client, env = clinical_client
    prescription_id, _item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["amoxicillin_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Three times daily",
            "duration": "7 days",
            "route": "Oral",
            "instructions": "Prototype antibiotic order.",
        },
    )

    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )

    assert review_response.status_code == 200
    review = AgentRunSummary.model_validate(review_response.json())
    assert any(alert.alert_type == "amoxicillin_allergy_risk" for alert in review.alerts)
    assert any(alert.severity.value == "CRITICAL" for alert in review.alerts)


def test_duplicate_review_is_idempotent_and_new_review_after_modification(clinical_client):
    client, env = clinical_client
    prescription_id, item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Twice daily",
            "duration": "3 days",
            "route": "Oral",
            "instructions": "Prototype stable review path.",
        },
    )

    first_review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    second_review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    assert first_review.status_code == 200
    assert second_review.status_code == 200
    assert first_review.json()["run_id"] == second_review.json()["run_id"]

    patch_response = client.patch(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items/{item_id}",
        headers=doctor_headers(env["doctor_id"]),
        json={"duration": "10 days"},
    )
    third_review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )

    assert patch_response.status_code == 200
    assert third_review.status_code == 200
    assert third_review.json()["run_id"] != first_review.json()["run_id"]


def test_acknowledge_override_and_finalisation_rules(clinical_client):
    client, env = clinical_client
    prescription_id, _item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["meera_id"],
        {
            "medication_id": env["ibuprofen_id"],
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Prototype blocking review path.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    ).json()

    blocking_alerts = [alert for alert in review["alerts"] if alert["is_blocking"]]
    assert blocking_alerts

    acknowledge = client.post(
        f"/api/v1/clinical/alerts/{blocking_alerts[0]['id']}/acknowledge",
        headers=doctor_headers(env["doctor_id"]),
        json={"note": "Doctor reviewed the prototype alert."},
    )
    blocked_finalise = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(env["doctor_id"]),
        json={"confirmation_note": "Try finalise"},
    )
    empty_override = client.post(
        f"/api/v1/clinical/alerts/{blocking_alerts[0]['id']}/override",
        headers=doctor_headers(env["doctor_id"]),
        json={"decision": "CONTINUE_WITH_OVERRIDE", "reason_code": "test", "reason_text": ""},
    )

    assert acknowledge.status_code == 200
    assert acknowledge.json()["alert"]["status"] == "ACCEPTED"
    assert blocked_finalise.status_code == 409
    assert empty_override.status_code == 422

    for alert in blocking_alerts:
        override = client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(env["doctor_id"]),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "prototype_override",
                "reason_text": "Clinician accepts responsibility in prototype flow.",
            },
        )
        assert override.status_code == 200

    finalise = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(env["doctor_id"]),
        json={"confirmation_note": "Override path finalisation"},
    )
    edit_after_finalise = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items",
        headers=doctor_headers(env["doctor_id"]),
        json={
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Once daily",
            "duration": "1 day",
            "route": "Oral",
            "instructions": "Should be rejected.",
        },
    )

    assert finalise.status_code == 200
    assert finalise.json()["status"] == "FINALISED"
    assert edit_after_finalise.status_code == 409


def test_blocking_abstention_prevents_finalisation(clinical_client):
    client, env = clinical_client
    prescription_id, _item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "",
            "duration": "",
            "route": "Oral",
            "instructions": "Incomplete prototype order.",
        },
    )

    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    finalise_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(env["doctor_id"]),
        json={"confirmation_note": "Should remain blocked"},
    )

    assert review_response.status_code == 200
    assert any(alert["recommendation"] == "REQUEST_INFORMATION" for alert in review_response.json()["alerts"])
    assert finalise_response.status_code == 409
    assert "Missing-evidence" in finalise_response.json()["detail"]


def test_cross_hospital_access_is_rejected(clinical_client):
    client, env = clinical_client
    patient_response = client.get(
        f"/api/v1/clinical/patients/{env['meera_id']}", headers=doctor_headers(env["remote_doctor_id"])
    )
    prescription_id, _item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Twice daily",
            "duration": "3 days",
            "route": "Oral",
            "instructions": "Cross hospital access test.",
        },
    )
    prescription_response = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}", headers=doctor_headers(env["remote_doctor_id"])
    )

    assert patient_response.status_code == 403
    assert prescription_response.status_code == 403


def test_failed_agent_execution_is_visible_and_blocks_finalisation(clinical_client, monkeypatch):
    client, env = clinical_client
    prescription_id, _item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Twice daily",
            "duration": "3 days",
            "route": "Oral",
            "instructions": "Failure path test.",
        },
    )

    original_run = SafetyAgent.run

    def fail_run(self, snapshot, prior_results):
        raise RuntimeError("forced deterministic failure")

    monkeypatch.setattr(SafetyAgent, "run", fail_run)
    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": True},
    )
    monkeypatch.setattr(SafetyAgent, "run", original_run)

    events_response = client.get(
        f"/api/v1/clinical/agent-events?prescription_id={prescription_id}",
        headers=doctor_headers(env["doctor_id"]),
    )
    finalise_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(env["doctor_id"]),
        json={"confirmation_note": "Should remain blocked"},
    )

    assert review_response.status_code == 200
    assert review_response.json()["finalisation_blocked"] is True
    assert events_response.status_code == 200
    assert any(event["execution_status"] == "FAILED" for event in events_response.json())
    assert any(event["execution_status"] == "SKIPPED" for event in events_response.json())
    assert finalise_response.status_code == 409


def test_learning_fallback_is_persisted_without_breaking_api_contract(clinical_client, monkeypatch):
    client, env = clinical_client
    prescription_id, _item_id = create_prescription_with_item(
        client,
        env["doctor_id"],
        env["arjun_id"],
        {
            "medication_id": env["paracetamol_id"],
            "dose": "500",
            "unit": "mg",
            "frequency": "Twice daily",
            "duration": "3 days",
            "route": "Oral",
            "instructions": "Federated fallback path test.",
        },
    )

    def fail_run(self, snapshot, prior_results):
        raise RuntimeError("forced federated provider failure")

    monkeypatch.setattr(FederatedEvidenceAgent, "run", fail_run)
    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": True},
    )

    assert review_response.status_code == 200
    review = AgentRunSummary.model_validate(review_response.json())
    assert review.orchestration["fallback_agents"] == ["learning_agent"]
    assert review.evidence_summary["evidence_type"] == "simulated_federated_prototype"

    events_response = client.get(
        f"/api/v1/clinical/agent-events?run_id={review.run_id}",
        headers=doctor_headers(env["doctor_id"]),
    )
    assert events_response.status_code == 200
    learning_event = next(event for event in events_response.json() if event["agent_name"] == "learning_agent")
    assert learning_event["input_summary"]["fallback_used"] is True
