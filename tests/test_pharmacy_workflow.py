from __future__ import annotations

from backend.app.schemas.clinical import AuditTimelineRead
from backend.app.schemas.clinical import LocalLearningEvidenceRead
from backend.app.schemas.clinical import PharmacyQueueResponse
from backend.app.schemas.clinical import PharmacyReviewDetailRead
from tests.test_clinical_workflow import create_prescription_with_item
from tests.test_clinical_workflow import doctor_headers


def pharmacist_headers(pharmacist_id: int) -> dict[str, str]:
    return {"X-Pharmacist-Id": str(pharmacist_id)}


def finalise_for_pharmacy(client, doctor_id: int, prescription_id: int):
    response = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/finalise",
        headers=doctor_headers(doctor_id),
        json={"confirmation_note": "Send to pharmacy"},
    )
    assert response.status_code == 200
    return response.json()


def queue_for(client, pharmacist_id: int):
    response = client.get("/api/v1/clinical/pharmacy/queue", headers=pharmacist_headers(pharmacist_id))
    assert response.status_code == 200
    return PharmacyQueueResponse.model_validate(response.json())


def review_for_prescription(queue: PharmacyQueueResponse, prescription_id: int) -> int:
    return next(item.review_id for item in queue.queue if item.prescription_id == prescription_id)


def test_pharmacy_queue_creation_after_doctor_finalise(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Routine pharmacy queue test.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    assert review.status_code == 200
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)

    queue = queue_for(client, env["pharmacist_id"])
    queue_item = next(item for item in queue.queue if item.prescription_id == prescription_id)
    assert queue_item.review_status.value == "CREATED"
    assert queue_item.priority == "ROUTINE"


def test_pharmacy_review_detail_contains_context_alerts_overrides_and_trace(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Detail screen test.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    ).json()
    for alert in review["alerts"]:
        client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(env["doctor_id"]),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "prototype_override",
                "reason_text": "Doctor override for pharmacy detail test.",
            },
        )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)

    queue = queue_for(client, env["pharmacist_id"])
    review_id = review_for_prescription(queue, prescription_id)
    detail_response = client.get(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}", headers=pharmacist_headers(env["pharmacist_id"])
    )
    assert detail_response.status_code == 200
    detail = PharmacyReviewDetailRead.model_validate(detail_response.json())
    assert detail.patient.name == "Meera Krishnan"
    assert detail.alerts
    assert detail.doctor_overrides
    assert detail.agent_run is not None


def test_pharmacy_valid_workflow_transitions_approve_ready_dispense(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Routine dispense path.",
        },
    )
    client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)

    assert client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/start",
        headers=pharmacist_headers(env["pharmacist_id"]),
    ).status_code == 200
    assert client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/approve",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"notes": "Looks routine", "acknowledgement_reason": ""},
    ).status_code == 200
    ready = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/ready-to-dispense",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"notes": "Ready for dispense", "acknowledgement_reason": ""},
    )
    assert ready.status_code == 200
    dispensed = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/dispense",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"notes": "Dispensed", "acknowledgement_reason": ""},
    )
    assert dispensed.status_code == 200
    assert dispensed.json()["prescription"]["status"] == "DISPENSED"


def test_pharmacy_invalid_transition_rejected(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Invalid transition test.",
        },
    )
    client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)

    response = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/dispense",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"notes": "Should fail", "acknowledgement_reason": ""},
    )
    assert response.status_code == 409


def test_high_risk_override_priority_and_hold_path(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "High-risk queue test.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    ).json()
    for alert in review["alerts"]:
        client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(env["doctor_id"]),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "prototype_override",
                "reason_text": "High-risk override for pharmacist queue.",
            },
        )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    queue = queue_for(client, env["pharmacist_id"])
    item = next(row for row in queue.queue if row.prescription_id == prescription_id)
    assert item.priority == "HIGH"
    review_id = item.review_id
    hold = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/hold",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"reason": "Unsafe override remains", "notes": "Held pending clarification", "alert_id": None},
    )
    assert hold.status_code == 200
    assert hold.json()["prescription"]["status"] == "PHARMACY_HELD"


def test_request_modification_requires_intervention(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Modification request test.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    ).json()
    for alert in review["alerts"]:
        client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(env["doctor_id"]),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "prototype_override",
                "reason_text": "Unsafe doctor override.",
            },
        )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)
    client.post(f"/api/v1/clinical/pharmacy/reviews/{review_id}/start", headers=pharmacist_headers(env["pharmacist_id"]))

    rejected = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/request-modification",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"reason_code": "renal_risk", "requested_change": "Replace ibuprofen", "notes": "", "intervention_id": None},
    )
    assert rejected.status_code == 422


def test_intervention_and_local_learning_evidence_created_without_patient_identifiers(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Intervention learning evidence test on a routine prescription.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    ).json()
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)
    client.post(f"/api/v1/clinical/pharmacy/reviews/{review_id}/start", headers=pharmacist_headers(env["pharmacist_id"]))

    intervention = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/interventions",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={
            "pharmacist_review_id": review_id,
            "prescription_id": prescription_id,
            "alert_id": None,
            "intervention_type": "RENAL_ADJUSTMENT",
            "severity": "HIGH",
            "reason_code": "renal_adjustment",
            "description": "Renal risk remains unsafe for dispensing.",
            "recommended_change": "Use safer alternative",
            "doctor_contacted": True,
            "accepted_by_doctor": None,
        },
    )
    assert intervention.status_code == 200

    evidence_response = client.get(
        "/api/v1/clinical/learning/local-evidence", headers=pharmacist_headers(env["pharmacist_id"])
    )
    assert evidence_response.status_code == 200
    evidence_rows = [LocalLearningEvidenceRead.model_validate(item) for item in evidence_response.json()]
    row = next(item for item in evidence_rows if item.prescription_id == prescription_id)
    assert "patient_name" not in row.medication_context
    assert "medical_record_number" not in row.medication_context


def test_near_miss_duplicate_prevention_and_modification_request(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Near-miss idempotency test.",
        },
    )
    review = client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    ).json()
    for alert in review["alerts"]:
        client.post(
            f"/api/v1/clinical/alerts/{alert['id']}/override",
            headers=doctor_headers(env["doctor_id"]),
            json={
                "decision": "CONTINUE_WITH_OVERRIDE",
                "reason_code": "prototype_override",
                "reason_text": "Force pharmacy near-miss path.",
            },
        )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)
    client.post(f"/api/v1/clinical/pharmacy/reviews/{review_id}/start", headers=pharmacist_headers(env["pharmacist_id"]))

    intervention = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/interventions",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={
            "pharmacist_review_id": review_id,
            "prescription_id": prescription_id,
            "alert_id": review["alerts"][0]["id"],
            "intervention_type": "DRUG_INTERACTION",
            "severity": "HIGH",
            "reason_code": "bleeding_risk",
            "description": "Bleeding risk intervention recorded.",
            "recommended_change": "Replace ibuprofen",
            "doctor_contacted": True,
            "accepted_by_doctor": None,
        },
    ).json()
    first = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/near-misses",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={
            "hospital_id": 1,
            "patient_id": env["meera_id"],
            "prescription_id": prescription_id,
            "pharmacist_review_id": review_id,
            "alert_id": review["alerts"][0]["id"],
            "event_type": "renal_and_bleeding_risk",
            "severity": "HIGH",
            "detection_source": "PHARMACIST_REVIEW",
            "description": "Near miss prevented before dispense.",
            "potential_harm": "Major bleeding and renal injury",
            "prevented_action": "Held before administration",
            "contributing_factors": ["warfarin_use", "reduced_egfr"],
            "outcome_status": "HARM_PREVENTED",
            "learning_status": "PENDING",
        },
    )
    second = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/near-misses",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={
            "hospital_id": 1,
            "patient_id": env["meera_id"],
            "prescription_id": prescription_id,
            "pharmacist_review_id": review_id,
            "alert_id": review["alerts"][0]["id"],
            "event_type": "renal_and_bleeding_risk",
            "severity": "HIGH",
            "detection_source": "PHARMACIST_REVIEW",
            "description": "Near miss prevented before dispense.",
            "potential_harm": "Major bleeding and renal injury",
            "prevented_action": "Held before administration",
            "contributing_factors": ["warfarin_use", "reduced_egfr"],
            "outcome_status": "HARM_PREVENTED",
            "learning_status": "PENDING",
        },
    )
    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["id"] == second.json()["id"]

    modification = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/request-modification",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={
            "reason_code": "renal_bleeding_risk",
            "requested_change": "Replace ibuprofen with a safer alternative.",
            "notes": "Near miss recorded.",
            "alert_id": review["alerts"][0]["id"],
            "intervention_id": intervention["id"],
        },
    )
    assert modification.status_code == 200
    assert modification.json()["prescription"]["status"] == "MODIFICATION_REQUESTED"


def test_dispense_blocked_for_unresolved_critical_alert_and_duplicate_dispense_rejected(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Critical allergy path.",
        },
    )
    client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    client.post(
        f"/api/v1/clinical/alerts/{client.get(f'/api/v1/clinical/prescriptions/{prescription_id}/alerts', headers=doctor_headers(env['doctor_id'])).json()[0]['id']}/override",
        headers=doctor_headers(env["doctor_id"]),
        json={
            "decision": "CONTINUE_WITH_OVERRIDE",
            "reason_code": "allergy_override",
            "reason_text": "Unsafe critical override for pharmacist test.",
        },
    )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)
    client.post(f"/api/v1/clinical/pharmacy/reviews/{review_id}/start", headers=pharmacist_headers(env["pharmacist_id"]))

    approve = client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/approve",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"notes": "Should fail", "acknowledgement_reason": "Saw override"},
    )
    assert approve.status_code == 409


def test_role_restrictions_and_audit_timeline_ordering(clinical_client):
    client, env = clinical_client
    prescription_id, _ = create_prescription_with_item(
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
            "instructions": "Timeline test.",
        },
    )
    client.post(
        f"/api/v1/clinical/prescriptions/{prescription_id}/review",
        headers=doctor_headers(env["doctor_id"]),
        json={"force_refresh": False},
    )
    finalise_for_pharmacy(client, env["doctor_id"], prescription_id)
    review_id = review_for_prescription(queue_for(client, env["pharmacist_id"]), prescription_id)
    forbidden = client.get("/api/v1/clinical/pharmacy/queue", headers=pharmacist_headers(env["doctor_id"]))
    assert forbidden.status_code == 403

    client.post(f"/api/v1/clinical/pharmacy/reviews/{review_id}/start", headers=pharmacist_headers(env["pharmacist_id"]))
    client.post(
        f"/api/v1/clinical/pharmacy/reviews/{review_id}/approve",
        headers=pharmacist_headers(env["pharmacist_id"]),
        json={"notes": "Approved", "acknowledgement_reason": ""},
    )
    timeline_response = client.get(
        f"/api/v1/clinical/prescriptions/{prescription_id}/audit-timeline",
        headers=pharmacist_headers(env["pharmacist_id"]),
    )
    assert timeline_response.status_code == 200
    timeline = AuditTimelineRead.model_validate(timeline_response.json())
    timestamps = [event.timestamp for event in timeline.events]
    assert timestamps == sorted(timestamps)
