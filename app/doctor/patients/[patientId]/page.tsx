"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PatientContextHeader } from "@/components/clinical/PatientContextHeader";
import { Tag } from "@/components/clinical/Tag";
import { PrototypeRenalEvidenceForm } from "@/components/doctor/PrototypeRenalEvidenceForm";
import { EmptyState, ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { useDoctorSession } from "@/components/doctor/DoctorProvider";
import type { PatientDetail } from "@/lib/clinical-api";
import { ClinicalApiError } from "@/lib/clinical-api";
import {
  clinicalButtonPrimary,
  clinicalButtonSecondary,
  clinicalTagTone,
  patientClinicalWarnings,
  prescriptionWorkflowLabel,
  statusTone,
} from "@/lib/clinical-ui";

export default function PatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const router = useRouter();
  const session = useDoctorSession();
  const patientId = Number(params?.patientId);
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingPrescription, setCreatingPrescription] = useState(false);
  const [showEvidenceForm, setShowEvidenceForm] = useState(false);

  useEffect(() => {
    async function loadPatient() {
      if (!session.doctorId || !Number.isFinite(patientId)) return;
      setLoading(true);
      try {
        const detail = await session.api.getPatient(session.doctorId, patientId);
        setPatient(detail);
        setError(null);
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : "Unable to load patient detail.");
      } finally {
        setLoading(false);
      }
    }

    void loadPatient();
  }, [patientId, session.api, session.doctorId]);

  async function createPrescription() {
    if (!session.doctorId || !patient) return;
    setCreatingPrescription(true);
    try {
      const prescription = await session.api.createPrescription(session.doctorId, {
        patient_id: patient.id,
        clinical_notes: `Prototype draft created from ${patient.name}'s patient record.`,
      });
      router.push(`/doctor/prescriptions/${prescription.id}`);
    } catch (creationError) {
      setError(creationError instanceof Error ? creationError.message : "Unable to create a prescription draft.");
      setCreatingPrescription(false);
    }
  }

  if (session.loading && loading) {
    return <LoadingState title="Opening patient record" message="Fetching the patient summary, prescriptions, and prototype context." />;
  }

  if (error) {
    return <ErrorState title="Patient record unavailable" message={error} actionLabel="Retry" onRetry={() => window.location.reload()} />;
  }

  if (!patient) {
    return <EmptyState title="Patient not found" message="The requested patient could not be loaded from the clinical API." actionHref="/doctor/patients" actionLabel="Back to patient list" />;
  }

  const warnings = patientClinicalWarnings(patient);
  const activeDraft = patient.existing_prescriptions.find((prescription) => !["FINALISED", "PHARMACY_REVIEW", "PHARMACY_HELD", "READY_TO_DISPENSE", "DISPENSED", "CANCELLED"].includes(prescription.status));

  return (
    <div className="px-5 py-5 sm:px-8 sm:py-6">
      <Link href="/doctor/patients" className="inline-flex items-center gap-1.5 text-sm font-semibold text-clinical-muted transition hover:text-clinical-ink">
        <span aria-hidden="true">&larr;</span> All patients
      </Link>

      <div className="mt-4">
        <PatientContextHeader patient={patient} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title="Conditions" body={patient.diagnoses.length > 0 ? patient.diagnoses.join(", ") : "No recorded diagnoses."} />
            <Panel
              title="Allergies"
              body={
                patient.allergies.length > 0
                  ? patient.allergies.map((entry) => `${entry.substance}: ${entry.reaction}`).join(" | ")
                  : "No allergy information recorded."
              }
            />
            <Panel title="Active medications" body={patient.active_medications.length > 0 ? patient.active_medications.map((entry) => `${entry.name} ${entry.dose ?? ""}`.trim()).join(" | ") : "No active medications recorded."} />
            <Panel
              title="Relevant clinical context"
              body={
                patient.relevant_labs.length > 0
                  ? patient.relevant_labs.map((entry) => `${entry.name}: ${entry.value ?? entry.label ?? "Prototype entry"}${entry.recent === true ? " (recent)" : ""}`).join(" | ")
                  : "No renal or laboratory context recorded."
              }
            />
          </div>

          {warnings.length > 0 ? (
            <div className="clinical-surface p-5">
              <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.12em] text-clinical-teal">Clinical warnings</p>
              <div className="mt-3 space-y-2.5">
                {warnings.map((warning) => (
                  <div key={warning} className="clinical-risk-bar border-clinical-warning rounded bg-clinical-warning/10 px-4 py-2.5 text-sm leading-6 text-clinical-ink">
                    {warning}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {showEvidenceForm ? (
            <PrototypeRenalEvidenceForm
              patientId={patient.id}
              doctorId={session.doctorId ?? 0}
              onSubmit={(payload) => {
                if (!session.doctorId) {
                  throw new ClinicalApiError(400, "Prototype doctor bootstrap is not complete yet.");
                }
                return session.api.submitPrototypeRenalEvidence(session.doctorId, patient.id, payload);
              }}
              onCompleted={(response) => {
                setPatient(response.patient);
                setShowEvidenceForm(false);
              }}
            />
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="clinical-surface p-5">
            <p className="text-sm font-semibold text-clinical-ink">Start a review</p>
            <div className="mt-3 flex flex-col gap-2.5">
              <button type="button" onClick={() => void createPrescription()} disabled={creatingPrescription} className={clinicalButtonPrimary}>
                {creatingPrescription ? "Creating draft..." : "Create prescription"}
              </button>
              {activeDraft ? (
                <Link href={`/doctor/prescriptions/${activeDraft.id}`} className={clinicalButtonSecondary}>
                  Continue existing draft
                </Link>
              ) : null}
              <button type="button" onClick={() => setShowEvidenceForm((current) => !current)} className={clinicalButtonSecondary}>
                {showEvidenceForm ? "Hide renal evidence form" : "Provide renal evidence"}
              </button>
            </div>
          </div>

          <div className="clinical-surface p-5">
            <p className="text-sm font-semibold text-clinical-ink">Existing prescriptions</p>
            {patient.existing_prescriptions.length === 0 ? (
              <p className="mt-3 text-sm text-clinical-muted">No prescriptions are recorded for this patient yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {patient.existing_prescriptions.map((prescription) => (
                  <Link
                    key={prescription.id}
                    href={`/doctor/prescriptions/${prescription.id}`}
                    className="block rounded-[10px] border border-clinical-border px-3.5 py-3 transition hover:border-clinical-blue/40 hover:bg-clinical-canvas"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-clinical-ink">Prescription #{prescription.id}</p>
                        <p className="mt-0.5 truncate text-xs text-clinical-muted">{prescription.item_summary.join(", ") || "No items yet"}</p>
                      </div>
                      <Tag tone={clinicalTagTone(statusTone(prescription.status))}>{prescriptionWorkflowLabel(prescription.status)}</Tag>
                    </div>
                    {prescription.blocking_alert_count > 0 ? (
                      <p className="mt-1.5 text-xs font-semibold text-clinical-critical">{prescription.blocking_alert_count} blocking item(s)</p>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, body }: { title: string; body: string }) {
  return (
    <div className="clinical-surface p-4">
      <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">{title}</p>
      <p className="mt-2 text-sm leading-6 text-clinical-ink/85">{body}</p>
    </div>
  );
}
