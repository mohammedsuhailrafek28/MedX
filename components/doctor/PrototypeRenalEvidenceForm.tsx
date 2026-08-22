"use client";

import { useState } from "react";
import { Tag } from "@/components/clinical/Tag";
import { ClinicalApiError, type PrototypeEvidenceResponse } from "@/lib/clinical-api";
import { clinicalButtonPrimary, clinicalInput } from "@/lib/clinical-ui";

type PrototypeRenalEvidenceFormProps = {
  patientId: number;
  doctorId: number;
  onSubmit: (payload: { value: string; collected_at: string; note: string; recent: boolean }) => Promise<PrototypeEvidenceResponse>;
  onCompleted?: (response: PrototypeEvidenceResponse) => void;
};

export function PrototypeRenalEvidenceForm({
  patientId,
  doctorId,
  onSubmit,
  onCompleted,
}: PrototypeRenalEvidenceFormProps) {
  const [value, setValue] = useState("42 mL/min/1.73m2");
  const [collectedAt, setCollectedAt] = useState("2026-08-06T09:30");
  const [note, setNote] = useState("Prototype renal confirmation for the Stage 1 demo.");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await onSubmit({
        value,
        collected_at: new Date(collectedAt).toISOString(),
        note,
        recent: true,
      });
      setSuccess(`Prototype renal evidence recorded for patient ${patientId}. ${response.invalidated_prescription_ids.length} prescription review(s) were invalidated.`);
      onCompleted?.(response);
    } catch (submitError) {
      setError(submitError instanceof ClinicalApiError ? submitError.detail : "Unable to submit prototype renal evidence.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded border border-clinical-blue/25 bg-clinical-blue/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.14em] text-clinical-blue">
            Prototype renal evidence
          </p>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-clinical-ink/80">
            This form records simulated prototype evidence only. It is not an EHR integration and will invalidate any
            active review signatures for this patient so a new review can run.
          </p>
        </div>
        <Tag tone="blue">Doctor #{doctorId}</Tag>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
            eGFR value
          </span>
          <input value={value} onChange={(event) => setValue(event.target.value)} className={clinicalInput} />
        </label>

        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
            Collected at
          </span>
          <input
            type="datetime-local"
            value={collectedAt}
            onChange={(event) => setCollectedAt(event.target.value)}
            className={clinicalInput}
          />
        </label>

        <label className="block lg:col-span-1">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
            Prototype note
          </span>
          <input value={note} onChange={(event) => setNote(event.target.value)} className={clinicalInput} />
        </label>
      </div>

      {error ? <p className="mt-4 text-sm text-clinical-critical">{error}</p> : null}
      {success ? <p className="mt-4 text-sm text-clinical-verified">{success}</p> : null}

      <button type="submit" disabled={submitting} className={`${clinicalButtonPrimary} mt-5`}>
        {submitting ? "Recording prototype evidence..." : "Record prototype renal evidence"}
      </button>
    </form>
  );
}
