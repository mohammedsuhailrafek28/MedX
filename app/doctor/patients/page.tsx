"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useState } from "react";
import { Tag } from "@/components/clinical/Tag";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { useDoctorSession } from "@/components/doctor/DoctorProvider";
import type { PatientSummary } from "@/lib/clinical-api";
import {
  activeMedicationCount,
  allergyRiskMarker,
  clinicalInput,
  clinicalTagTone,
  conciseRiskMarker,
  prescriptionWorkflowLabel,
  statusTone,
} from "@/lib/clinical-ui";

export default function DoctorPatientsPage() {
  const session = useDoctorSession();
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    async function loadPatients() {
      if (!session.doctorId) return;
      setLoading(true);
      try {
        const nextPatients = await session.api.listPatients(session.doctorId);
        setPatients(nextPatients);
        setError(null);
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : "Unable to load the patient list.");
      } finally {
        setLoading(false);
      }
    }

    void loadPatients();
  }, [session.api, session.doctorId]);

  if (session.loading && loading) {
    return <LoadingState title="Loading patient queue" message="Fetching patients from the clinical API." />;
  }

  if (error) {
    return <ErrorState title="Patient queue unavailable" message={error} actionLabel="Retry" onRetry={() => window.location.reload()} />;
  }

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filteredPatients = patients.filter((patient) => {
    if (!normalizedQuery) return true;
    return (
      patient.name.toLowerCase().includes(normalizedQuery) ||
      patient.diagnoses.some((diagnosis) => diagnosis.toLowerCase().includes(normalizedQuery)) ||
      patient.medical_record_number.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="space-y-5 px-5 py-5 sm:px-8 sm:py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-clinical-teal">Patients</p>
          <h1 className="mt-1 text-xl font-semibold leading-tight tracking-[-0.02em] text-clinical-ink">Seeded prototype patients</h1>
        </div>
        <label className="block w-full max-w-xs">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, diagnosis, or MRN"
            aria-label="Search patients"
            className={clinicalInput}
          />
        </label>
      </div>

      {filteredPatients.length === 0 ? (
        <div className="clinical-surface p-6">
          <p className="text-sm text-clinical-muted">No patients matched the current search.</p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredPatients.map((patient) => {
            const recentPrescription = session.dashboard?.recent_prescriptions.find(
              (entry) => entry.patient_name === patient.name
            );
            return (
              <Link
                key={patient.id}
                href={`/doctor/patients/${patient.id}`}
                className="rounded-[16px] border border-clinical-border bg-clinical-surface p-6 transition duration-200 hover:border-clinical-blue/40 hover:bg-clinical-frost active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xl font-semibold text-clinical-ink">{patient.name}</p>
                    <p className="mt-1.5 text-sm text-clinical-muted">
                      {patient.age} years old &middot; {patient.sex} &middot; {patient.medical_record_number}
                    </p>
                  </div>
                  <Tag tone="muted">{activeMedicationCount(patient)} active meds</Tag>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Tag tone="warning">{conciseRiskMarker(patient)}</Tag>
                  <Tag tone={patient.allergies.length > 0 ? "critical" : "muted"}>{allergyRiskMarker(patient)}</Tag>
                  {recentPrescription ? (
                    <Tag tone={clinicalTagTone(statusTone(recentPrescription.status))}>
                      {prescriptionWorkflowLabel(recentPrescription.status)}
                    </Tag>
                  ) : null}
                </div>

                <div className="mt-5 grid gap-4 border-t border-clinical-border pt-4 sm:grid-cols-2">
                  <div>
                    <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
                      Conditions
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-clinical-ink/85">{patient.diagnoses.join(", ")}</p>
                  </div>
                  <div>
                    <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
                      Prototype context
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-clinical-ink/85">
                      {patient.relevant_labs.length > 0
                        ? `${patient.relevant_labs.length} lab/context entries available.`
                        : "No additional lab context available."}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
