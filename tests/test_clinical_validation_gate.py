from __future__ import annotations

from datetime import UTC
from datetime import datetime

from backend.app.schemas.clinical import AgentRunDetail
from backend.app.schemas.clinical import AgentRunSummary
from backend.app.schemas.clinical import DashboardRead
from backend.app.schemas.clinical import PatientDetailRead
from backend.app.schemas.clinical import PrototypeContextRead
from backend.app.schemas.clinical import PrototypeEvidenceResponse
from backend.app.schemas.clinical import PrescriptionRead


def doctor_headers(doctor_id: int) -> dict[str, str]:
    return {"X-Doctor-Id": str(doctor_id)}


def resolve_seeded_doctor(client) -> dict[str, object]:
    response = client.get("/api/v1/clinical/prototype-context?email=anika.rao@medx-demo.local")
    assert response.status_code == 200
    context = PrototypeContextRead.model_validate(response.json())
    assert context.doctor_header_name == "X-Doctor-Id"
    assert context.recommended_doctor_id_env_var == "NEXT_PUBLIC_MEDX_DOCTOR_ID"
    assert len(context.doctors) == 1
    return context.doctors[0].model_dump()


def create_draft_prescription(client, doctor_id: int, patient_id: int, note: str) -> int:
    response = client.post(
        "/api/v1/clinical/prescriptions",
        headers=doctor_headers(doctor_id),
        json={"patient_id": patient_id, "clinical_notes": note},
    )
    assert response.status_code == 200
    return response.json()["id"]


def add_item(client, doctor_id: int, prescription_id: int, payload: dict[str, object]) -> int:
    response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items",
        headers=doctor_headers(doctor_id),
        json=payload,
    )
    assert response.status_code == 200
    return response.json()["id"]


def test_full_meera_public_api_journey_and_frontend_contract(clinical_client):
    client, env = clinical_client
    doctor = resolve_seeded_doctor(client)
    doctor_id = int(doctor["id"])

    dashboard_response = client.get("/api/v1/clinical/dashboard", headers=doctor_headers(doctor_id))
    patients_response = client.get("/api/v1/clinical/patients", headers=doctor_headers(doctor_id))
    assert dashboard_response.status_code == 200
    dashboard = DashboardRead.model_validate(dashboard_response.json())
    assert dashboard.doctor.email == "anika.rao@medx-demo.local"
    assert dashboard.patient_queue
    assert dashboard.near_miss_placeholder_metric
    assert dashboard.federation_model_version_placeholder

    assert patients_response.status_code == 200
    meera_row = next(patient for patient in patients_response.json() if patient["name"] == "Meera Krishnan")
    meera_detail_response = client.get(
        f"/api/v1/clinical/patients/{meera_row['id']}", headers=doctor_headers(doctor_id)
    )
    assert meera_detail_response.status_code == 200
    meera = PatientDetailRead.model_validate(meera_detail_response.json())
    assert meera.age == 68
    assert "Chronic kidney disease" in meera.diagnoses
    assert meera.allergies is not None
    assert any(med["name"] == "Warfarin" for med in meera.active_medications)
    assert any(lab["name"] == "eGFR" for lab in meera.relevant_labs)
    assert meera.hospital.name == "MedX Apollo Clinical Sandbox"
    assert meera.existing_prescriptions

    prescription_id = create_draft_prescription(client, doctor_id, meera.id, "Validation-gate Meera journey")
    item_id = add_item(
        client,
        doctor_id,
        prescription_id,
        {
            "medication_id": env["ibuprofen_id"],
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Validation journey ibuprofen order.",
        },
    )
    assert item_id > 0

    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(doctor_id),
        json={"force_refresh": False},
    )
    assert review_response.status_code == 200
    review = AgentRunSummary.model_validate(review_response.json())
    alert_types = {alert.alert_type for alert in review.alerts}
    assert "warfarin_nsaid_bleeding_risk" in alert_types
    assert "ibuprofen_ckd_renal_risk" in alert_types
    assert "missing_recent_renal_confirmation" in alert_types
    assert review.evidence_summary["evidence_type"] == "simulated_federated_prototype"
    assert "Detected:" in review.explanation
    assert "Limitations:" in review.explanation
    first_run_id = review.run_id

    alerts_response = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/alerts", headers=doctor_headers(doctor_id)
    )
    assert alerts_response.status_code == 200
    first_alerts = alerts_response.json()
    assert len(first_alerts) >= 3
    first_alert_ids = {alert["id"] for alert in first_alerts}

    run_response = client.get(f"/api/v1/clinical/agent-runs/{first_run_id}", headers=doctor_headers(doctor_id))
    assert run_response.status_code == 200
    first_run = AgentRunDetail.model_validate(run_response.json())
    assert len(first_run.events) == 7

    patch_response = client.patch(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items/{item_id}",
        headers=doctor_headers(doctor_id),
        json={"medication_id": env["paracetamol_id"], "instructions": "Switched to safer prototype alternative."},
    )
    assert patch_response.status_code == 200

    superseded_alerts_response = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/alerts", headers=doctor_headers(doctor_id)
    )
    assert superseded_alerts_response.status_code == 200
    superseded_alerts = superseded_alerts_response.json()
    old_alerts = [alert for alert in superseded_alerts if alert["id"] in first_alert_ids]
    assert old_alerts
    assert all(alert["status"] == "RESOLVED" for alert in old_alerts)
    assert all(alert["decision"] == "Superseded by prescription revision." for alert in old_alerts)

    second_review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(doctor_id),
        json={"force_refresh": False},
    )
    assert second_review_response.status_code == 200
    second_review = AgentRunSummary.model_validate(second_review_response.json())
    assert second_review.run_id != first_run_id
    assert second_review.finalisation_blocked is False
    assert second_review.alerts == []

    old_run_response = client.get(f"/api/v1/clinical/agent-runs/{first_run_id}", headers=doctor_headers(doctor_id))
    assert old_run_response.status_code == 200
    assert old_run_response.json()["run_id"] == first_run_id

    finalise_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(doctor_id),
        json={"confirmation_note": "Validation gate finalisation"},
    )
    assert finalise_response.status_code == 200
    finalised = PrescriptionRead.model_validate(finalise_response.json())
    assert finalised.status.value == "FINALISED"

    edit_rejected = client.patch(
        f"/api/v1/clinical/prescriptions/{prescription_id}/items/{item_id}",
        headers=doctor_headers(doctor_id),
        json={"duration": "7 days"},
    )
    assert edit_rejected.status_code == 409


def test_patient_level_missing_evidence_resolution_via_public_api(clinical_client):
    client, env = clinical_client
    doctor_id = int(resolve_seeded_doctor(client)["id"])
    meera_id = next(
        patient["id"]
        for patient in client.get("/api/v1/clinical/patients", headers=doctor_headers(doctor_id)).json()
        if patient["name"] == "Meera Krishnan"
    )
    prescription_id = create_draft_prescription(client, doctor_id, meera_id, "Renal evidence resolution path")
    _item_id = add_item(
        client,
        doctor_id,
        prescription_id,
        {
            "medication_id": env["ibuprofen_id"],
            "dose": "400",
            "unit": "mg",
            "frequency": "Every 8 hours",
            "duration": "5 days",
            "route": "Oral",
            "instructions": "Stay on ibuprofen for evidence resolution test.",
        },
    )
    first_review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(doctor_id),
        json={"force_refresh": False},
    )
    assert first_review.status_code == 200
    first_summary = AgentRunSummary.model_validate(first_review.json())
    assert "missing_recent_renal_confirmation" in {alert.alert_type for alert in first_summary.alerts}

    evidence_response = client.post(
        f"/api/v1/clinical/patients/{meera_id}/prototype-evidence/renal",
        headers=doctor_headers(doctor_id),
        json={
            "value": "42 mL/min/1.73m2",
            "collected_at": datetime(2026, 8, 6, 9, 30, tzinfo=UTC).isoformat(),
            "note": "Prototype renal check entered for validation gate.",
            "recent": True,
        },
    )
    assert evidence_response.status_code == 200
    evidence = PrototypeEvidenceResponse.model_validate(evidence_response.json())
    assert prescription_id in evidence.invalidated_prescription_ids
    assert any(lab.get("recent") is True for lab in evidence.patient.relevant_labs if lab["name"] == "eGFR")

    second_review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(doctor_id),
        json={"force_refresh": False},
    )
    assert second_review.status_code == 200
    second_summary = AgentRunSummary.model_validate(second_review.json())
    alert_types = {alert.alert_type for alert in second_summary.alerts}
    assert "missing_recent_renal_confirmation" not in alert_types
    assert "warfarin_nsaid_bleeding_risk" in alert_types
    assert "ibuprofen_ckd_renal_risk" in alert_types


def test_full_arjun_public_api_journey_and_override_policy(clinical_client):
    client, _env = clinical_client
    doctor_id = int(resolve_seeded_doctor(client)["id"])
    arjun = next(
        patient
        for patient in client.get("/api/v1/clinical/patients", headers=doctor_headers(doctor_id)).json()
        if patient["name"] == "Arjun Patel"
    )
    arjun_detail_response = client.get(
        f"/api/v1/clinical/patients/{arjun['id']}", headers=doctor_headers(doctor_id)
    )
    assert arjun_detail_response.status_code == 200
    arjun_detail = PatientDetailRead.model_validate(arjun_detail_response.json())
    assert any(allergy["substance"] == "Amoxicillin" for allergy in arjun_detail.allergies)

    medications = client.get("/api/v1/clinical/medications", headers=doctor_headers(doctor_id)).json()
    amoxicillin_id = next(med["id"] for med in medications if med["generic_name"] == "Amoxicillin")
    prescription_id = create_draft_prescription(client, doctor_id, arjun_detail.id, "Validation-gate Arjun journey")
    _item_id = add_item(
        client,
        doctor_id,
        prescription_id,
        {
            "medication_id": amoxicillin_id,
            "dose": "500",
            "unit": "mg",
            "frequency": "Three times daily",
            "duration": "7 days",
            "route": "Oral",
            "instructions": "Validation journey amoxicillin order.",
        },
    )
    review_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(doctor_id),
        json={"force_refresh": False},
    )
    assert review_response.status_code == 200
    summary = AgentRunSummary.model_validate(review_response.json())
    allergy_alert = next(alert for alert in summary.alerts if alert.alert_type == "amoxicillin_allergy_risk")
    assert allergy_alert.severity.value == "CRITICAL"

    blocked_finalise = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(doctor_id),
        json={"confirmation_note": "Should block before override"},
    )
    assert blocked_finalise.status_code == 409

    override_response = client.post(
        f"/api/v1/clinical/alerts/{allergy_alert.id}/override",
        headers=doctor_headers(doctor_id),
        json={
            "decision": "CONTINUE_WITH_OVERRIDE",
            "reason_code": "documented_exception",
            "reason_text": "Prototype override recorded for validation gate.",
        },
    )
    assert override_response.status_code == 200
    assert override_response.json()["alert"]["status"] == "OVERRIDDEN"

    alerts_after_override = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/alerts", headers=doctor_headers(doctor_id)
    )
    assert alerts_after_override.status_code == 200
    assert any(alert["status"] == "OVERRIDDEN" for alert in alerts_after_override.json())

    finalise_response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(doctor_id),
        json={"confirmation_note": "Override path accepted by current prototype policy"},
    )
    assert finalise_response.status_code == 200
    assert finalise_response.json()["status"] == "FINALISED"
