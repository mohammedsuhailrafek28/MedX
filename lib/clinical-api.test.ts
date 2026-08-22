import test from "node:test";
import assert from "node:assert/strict";
import {
  bootstrapClinicalPharmacist,
  bootstrapClinicalDoctor,
  ClinicalApiError,
  createClinicalApi,
  resolvePrototypeDoctor,
  resolvePrototypePharmacist,
  type PharmacyPrototypeContextResponse,
  type PrototypeContextResponse,
} from "@/lib/clinical-api";

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("resolvePrototypeDoctor prefers Anika Rao without hardcoded numeric seed IDs", () => {
  const context: PrototypeContextResponse = {
    doctor_header_name: "X-Doctor-Id",
    recommended_doctor_id_env_var: "NEXT_PUBLIC_MEDX_DOCTOR_ID",
    prototype_label: "Simulated prototype",
    doctors: [
      {
        id: 9,
        name: "Fallback Doctor",
        email: "fallback@medx-demo.local",
        prototype_label: "Simulated prototype",
        hospital: { id: 5, name: "North Hospital", code: "NH", region: "North" },
      },
      {
        id: 27,
        name: "Dr. Anika Rao",
        email: "anika.rao@medx-demo.local",
        prototype_label: "Simulated prototype",
        hospital: { id: 7, name: "Central Hospital", code: "CH", region: "Central" },
      },
    ],
  };

  assert.equal(resolvePrototypeDoctor(context)?.id, 27);
});

test("bootstrapClinicalDoctor falls back to public prototype context when no env doctor id is configured", async () => {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof Request ? input.url : input.toString();
    calls.push(url);

    if (url.includes("/api/v1/clinical/prototype-context")) {
      return jsonResponse({
        doctor_header_name: "X-Doctor-Id",
        recommended_doctor_id_env_var: "NEXT_PUBLIC_MEDX_DOCTOR_ID",
        prototype_label: "Simulated prototype",
        doctors: [
          {
            id: 12,
            name: "Dr. Anika Rao",
            email: "anika.rao@medx-demo.local",
            prototype_label: "Simulated prototype",
            hospital: { id: 3, name: "City General", code: "CGH", region: "South" },
          },
        ],
      });
    }

    if (url.includes("/api/v1/clinical/dashboard")) {
      assert.equal(init?.headers instanceof Headers ? init.headers.get("X-Doctor-Id") : null, "12");
      return jsonResponse({
        doctor: {
          id: 12,
          name: "Dr. Anika Rao",
          email: "anika.rao@medx-demo.local",
          prototype_label: "Simulated prototype",
          hospital: { id: 3, name: "City General", code: "CGH", region: "South" },
        },
        patient_queue: [],
        recent_prescriptions: [],
        high_risk_alerts: [],
        near_miss_placeholder_metric: "0",
        federation_model_version_placeholder: "fedmed-prototype-v1",
        prototype_label: "Simulated prototype",
      });
    }

    throw new Error(`Unexpected request: ${url}`);
  };

  const session = await bootstrapClinicalDoctor(fetcher);
  assert.equal(session.source, "prototype-context");
  assert.equal(session.doctorId, 12);
  assert.equal(session.doctor.email, "anika.rao@medx-demo.local");
  assert.match(calls[0], /prototype-context/);
  assert.match(calls[1], /dashboard/);
});

test("resolvePrototypePharmacist prefers Priya Menon without hardcoded numeric seed IDs", () => {
  const context: PharmacyPrototypeContextResponse = {
    pharmacist_header_name: "X-Pharmacist-Id",
    recommended_pharmacist_id_env_var: "NEXT_PUBLIC_MEDX_PHARMACIST_ID",
    prototype_label: "Simulated prototype",
    pharmacists: [
      {
        id: 3,
        name: "Fallback Pharmacist",
        email: "fallback.pharmacy@medx-demo.local",
        prototype_label: "Simulated prototype",
        hospital: { id: 1, name: "North Hospital", code: "NH", region: "North" },
      },
      {
        id: 18,
        name: "Priya Menon",
        email: "priya.menon@medx-demo.local",
        prototype_label: "Simulated prototype",
        hospital: { id: 2, name: "Central Hospital", code: "CH", region: "Central" },
      },
    ],
  };

  assert.equal(resolvePrototypePharmacist(context)?.id, 18);
});

test("bootstrapClinicalPharmacist falls back to public prototype context when no env pharmacist id is configured", async () => {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof Request ? input.url : input.toString();
    calls.push(url);

    if (url.includes("/api/v1/clinical/pharmacy/prototype-context")) {
      return jsonResponse({
        pharmacist_header_name: "X-Pharmacist-Id",
        recommended_pharmacist_id_env_var: "NEXT_PUBLIC_MEDX_PHARMACIST_ID",
        prototype_label: "Simulated prototype",
        pharmacists: [
          {
            id: 21,
            name: "Priya Menon",
            email: "priya.menon@medx-demo.local",
            prototype_label: "Simulated prototype",
            hospital: { id: 6, name: "City General", code: "CGH", region: "South" },
          },
        ],
      });
    }

    if (url.includes("/api/v1/clinical/pharmacy/queue")) {
      assert.equal(init?.headers instanceof Headers ? init.headers.get("X-Pharmacist-Id") : null, "21");
      return jsonResponse({
        pharmacist: {
          id: 21,
          name: "Priya Menon",
          email: "priya.menon@medx-demo.local",
          prototype_label: "Simulated prototype",
          hospital: { id: 6, name: "City General", code: "CGH", region: "South" },
        },
        queue: [],
        categories: {
          new_reviews: 0,
          high_risk: 0,
          doctor_overrides: 0,
          modification_requested: 0,
          ready_to_dispense: 0,
          held: 0,
          completed: 0,
        },
        prototype_label: "Simulated prototype",
      });
    }

    throw new Error(`Unexpected request: ${url}`);
  };

  const session = await bootstrapClinicalPharmacist(fetcher);
  assert.equal(session.source, "prototype-context");
  assert.equal(session.pharmacistId, 21);
  assert.equal(session.pharmacist.email, "priya.menon@medx-demo.local");
  assert.match(calls[0], /pharmacy\/prototype-context/);
  assert.match(calls[1], /pharmacy\/queue/);
});

test("createClinicalApi surfaces backend detail for failing requests", async () => {
  const api = createClinicalApi(async () => jsonResponse({ detail: "Cross-hospital access denied." }, 403));
  await assert.rejects(() => api.getDashboard(8), (error: unknown) => {
    assert.ok(error instanceof ClinicalApiError);
    assert.equal(error.status, 403);
    assert.equal(error.detail, "Cross-hospital access denied.");
    return true;
  });
});

test("updatePrescriptionItem sends protected patch requests for prescription editing", async () => {
  let seenMethod = "";
  let seenDoctorId = "";
  let seenBody = "";

  const api = createClinicalApi(async (_input, init) => {
    seenMethod = init?.method ?? "";
    seenBody = String(init?.body ?? "");
    seenDoctorId = init?.headers instanceof Headers ? init.headers.get("X-Doctor-Id") ?? "" : "";
    return jsonResponse({
      id: 5,
      prescription_id: 99,
      medication_id: 14,
      dose: "500",
      unit: "mg",
      frequency: "Twice daily",
      duration: "5 days",
      route: "Oral",
      instructions: "Take after food",
    });
  });

  await api.updatePrescriptionItem(12, 99, 5, {
    medication_id: 14,
    dose: "500",
    unit: "mg",
    frequency: "Twice daily",
    duration: "5 days",
    route: "Oral",
    instructions: "Take after food",
  });

  assert.equal(seenMethod, "PATCH");
  assert.equal(seenDoctorId, "12");
  assert.match(seenBody, /Take after food/);
});

test("acknowledgeAlert and overrideAlert send clinician action payloads", async () => {
  const requests: string[] = [];
  const api = createClinicalApi(async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof Request ? input.url : input.toString();
    requests.push(`${init?.method ?? "GET"} ${url} ${String(init?.body ?? "")}`);
    return jsonResponse({
      alert: {
        id: 101,
        prescription_id: 20,
        prescription_item_id: null,
        alert_type: "ALLERGY",
        severity: "HIGH",
        title: "Recorded allergy",
        technical_reason: "Prototype alert",
        clinician_explanation: "Prototype explanation",
        recommendation: "MODIFY_PRESCRIPTION",
        confidence: 0.95,
        decision: null,
        review_run_id: "run-1",
        is_blocking: true,
        evidence_source: [],
        status: "OPEN",
        created_at: "2026-08-06T09:00:00Z",
      },
      prescription: {
        id: 20,
        patient_id: 4,
        doctor_id: 12,
        hospital_id: 2,
        status: "ALERTED",
        clinical_notes: "Prototype",
        last_review_signature: "sig-1",
        last_review_run_id: "run-1",
        last_reviewed_at: "2026-08-06T09:00:00Z",
        created_at: "2026-08-06T08:55:00Z",
        finalised_at: null,
        items: [],
      },
      prototype_label: "Simulated prototype",
    });
  });

  await api.acknowledgeAlert(12, 101, "Doctor reviewed but has not resolved the risk.");
  await api.overrideAlert(12, 101, {
    decision: "CONTINUE_WITH_OVERRIDE",
    reason_code: "ALLERGY_RECHECKED",
    reason_text: "Clinician reviewed the chart and accepts the prototype override responsibility.",
  });

  assert.match(requests[0], /POST .*\/alerts\/101\/acknowledge/);
  assert.match(requests[0], /Doctor reviewed but has not resolved the risk/);
  assert.match(requests[1], /POST .*\/alerts\/101\/override/);
  assert.match(requests[1], /ALLERGY_RECHECKED/);
});

test("finalisePrescription preserves backend 409 workflow conflicts", async () => {
  const api = createClinicalApi(async () => jsonResponse({ detail: "Blocking alerts remain active." }, 409));
  await assert.rejects(
    () => api.finalisePrescription(12, 44, "Prototype finalisation confirmed by clinician."),
    (error: unknown) => {
      assert.ok(error instanceof ClinicalApiError);
      assert.equal(error.isConflict, true);
      assert.equal(error.detail, "Blocking alerts remain active.");
      return true;
    }
  );
});

test("finalisePrescription returns the updated immutable prescription state after success", async () => {
  const api = createClinicalApi(async () =>
    jsonResponse({
      id: 44,
      patient_id: 11,
      doctor_id: 12,
      hospital_id: 2,
      status: "FINALISED",
      clinical_notes: "Prototype review",
      last_review_signature: "sig-2",
      last_review_run_id: "run-2",
      last_reviewed_at: "2026-08-06T09:20:00Z",
      created_at: "2026-08-06T09:05:00Z",
      finalised_at: "2026-08-06T09:21:00Z",
      items: [],
    })
  );

  const finalised = await api.finalisePrescription(12, 44, "Prototype finalisation confirmed by clinician.");
  assert.equal(finalised.status, "FINALISED");
  assert.equal(finalised.finalised_at, "2026-08-06T09:21:00Z");
});

test("pharmacyRequest methods send pharmacist identity and preserve workflow conflicts", async () => {
  const requests: string[] = [];
  const api = createClinicalApi(async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof Request ? input.url : input.toString();
    requests.push(`${init?.method ?? "GET"} ${url} pharmacist=${init?.headers instanceof Headers ? init.headers.get("X-Pharmacist-Id") : ""} body=${String(init?.body ?? "")}`);
    if (url.includes("/dispense")) {
      return jsonResponse({ detail: "Prescription is not ready to dispense." }, 409);
    }
    return jsonResponse({
      pharmacist: {
        id: 18,
        name: "Priya Menon",
        email: "priya.menon@medx-demo.local",
        prototype_label: "Simulated prototype",
        hospital: { id: 2, name: "Central Hospital", code: "CH", region: "Central" },
      },
      queue: [],
      categories: {
        new_reviews: 1,
        high_risk: 1,
        doctor_overrides: 1,
        modification_requested: 0,
        ready_to_dispense: 0,
        held: 0,
        completed: 0,
      },
      prototype_label: "Simulated prototype",
    });
  });

  await api.getPharmacyQueue(18);
  await assert.rejects(
    () => api.dispenseReview(18, 44, { notes: "Prototype dispense", acknowledgement_reason: "Accepted." }),
    (error: unknown) => {
      assert.ok(error instanceof ClinicalApiError);
      assert.equal(error.status, 409);
      assert.equal(error.detail, "Prescription is not ready to dispense.");
      return true;
    }
  );

  assert.match(requests[0], /GET .*\/pharmacy\/queue pharmacist=18/);
  assert.match(requests[1], /POST .*\/pharmacy\/reviews\/44\/dispense pharmacist=18/);
  assert.match(requests[1], /Prototype dispense/);
});
