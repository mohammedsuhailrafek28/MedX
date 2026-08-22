import Link from "next/link";
import { Tag } from "@/components/clinical/Tag";
import type { ClinicalTagTone } from "@/lib/clinical-ui";

export type PatientContextHeaderPatient = {
  id: number;
  name: string;
  medical_record_number: string;
  age: number;
  sex: string;
  diagnoses: string[];
  allergies: Array<Record<string, unknown>>;
  hospital: { name: string; code: string };
};

/**
 * Compact, persistent identity strip for a clinical workspace: who the
 * patient is, their hospital, allergy/condition flags, and the current
 * review status — all in one line-height-conscious header instead of the
 * large narrative "patient record" card previously repeated on every
 * screen. Real backend fields only; no derived clinical claims are added
 * here beyond what the API already returns.
 */
export function PatientContextHeader({
  patient,
  statusTag,
  recordHref,
  dense = false,
}: {
  patient: PatientContextHeaderPatient;
  statusTag?: { tone: ClinicalTagTone; label: string };
  recordHref?: string;
  dense?: boolean;
}) {
  const allergySubstances = patient.allergies
    .map((entry) => String(entry.substance ?? "").trim())
    .filter((value) => value.length > 0 && value.toLowerCase() !== "none relevant");

  return (
    <div className={`clinical-surface flex flex-wrap items-center justify-between gap-4 ${dense ? "px-5 py-3.5" : "px-6 py-4"}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="truncate text-lg font-semibold leading-tight text-clinical-ink">{patient.name}</h1>
            <span className="font-clinicalMono text-xs text-clinical-muted">{patient.medical_record_number}</span>
          </div>
          <p className="mt-0.5 text-xs text-clinical-muted">
            {patient.age}y {patient.sex} &middot; {patient.hospital.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {patient.diagnoses.slice(0, 3).map((diagnosis) => (
            <Tag key={diagnosis} tone="muted">
              {diagnosis}
            </Tag>
          ))}
          {allergySubstances.length > 0 ? (
            <Tag tone="critical">
              {allergySubstances.length === 1 ? `Allergy: ${allergySubstances[0]}` : `${allergySubstances.length} allergies`}
            </Tag>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {statusTag ? <Tag tone={statusTag.tone}>{statusTag.label}</Tag> : null}
        {recordHref ? (
          <Link href={recordHref} className="text-xs font-semibold text-clinical-blue hover:underline">
            Open patient record
          </Link>
        ) : null}
      </div>
    </div>
  );
}
