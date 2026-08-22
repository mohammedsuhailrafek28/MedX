"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityPanel } from "@/components/clinical/ActivityPanel";
import { DecisionPanel } from "@/components/clinical/DecisionPanel";
import { EvidenceDrawer, RawPayloadView } from "@/components/clinical/EvidenceDrawer";
import { FindingsPanel } from "@/components/clinical/FindingsPanel";
import { PatientContextHeader } from "@/components/clinical/PatientContextHeader";
import { RiskRelationship } from "@/components/clinical/RiskRelationship";
import { ReviewQueue, type ReviewQueueItem } from "@/components/clinical/ReviewQueue";
import { Tag } from "@/components/clinical/Tag";
import { PrototypeRenalEvidenceForm } from "@/components/doctor/PrototypeRenalEvidenceForm";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { useDoctorSession } from "@/components/doctor/DoctorProvider";
import type {
  AgentRunDetail,
  AgentRunSummary,
  ClinicalAlert,
  MedicationSummary,
  PatientDetail,
  Prescription,
} from "@/lib/clinical-api";
import { ClinicalApiError } from "@/lib/clinical-api";
import {
  alertEvidenceSummary,
  alertMissingEvidence,
  canFinalisePrescription,
  clinicalButtonPrimary,
  clinicalButtonSecondary,
  clinicalInput,
  clinicalTagTone,
  finalisationBlockers,
  patientClinicalWarnings,
  prescriptionWorkflowLabel,
  statusTone,
} from "@/lib/clinical-ui";

type ItemDraft = {
  medication_id: number;
  dose: string;
  unit: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
};

const emptyDraft: ItemDraft = {
  medication_id: 0,
  dose: "",
  unit: "mg",
  frequency: "",
  duration: "",
  route: "Oral",
  instructions: "",
};

export default function PrescriptionWorkspacePage() {
  const params = useParams<{ prescriptionId: string }>();
  const session = useDoctorSession();
  const prescriptionId = Number(params?.prescriptionId);
  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [medications, setMedications] = useState<MedicationSummary[]>([]);
  const [alerts, setAlerts] = useState<ClinicalAlert[]>([]);
  const [review, setReview] = useState<AgentRunSummary | null>(null);
  const [runDetail, setRunDetail] = useState<AgentRunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [finalising, setFinalising] = useState(false);
  const [newItem, setNewItem] = useState<ItemDraft>(emptyDraft);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState<ItemDraft>(emptyDraft);
  const [showEvidenceForm, setShowEvidenceForm] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [decisionAlert, setDecisionAlert] = useState<ClinicalAlert | null>(null);
  const [evidenceAlert, setEvidenceAlert] = useState<ClinicalAlert | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (session.loading) return;
    if (!Number.isFinite(prescriptionId)) {
      setError("Prescription not found.");
      setLoading(false);
      return;
    }
    if (!session.doctorId) {
      setError(session.error ?? "Unable to resolve the prototype doctor session.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const nextPrescription = await session.api.getPrescription(session.doctorId, prescriptionId);
      const [nextPatient, nextMedications, nextAlerts] = await Promise.all([
        session.api.getPatient(session.doctorId, nextPrescription.patient_id),
        session.api.listMedications(session.doctorId),
        session.api.listAlerts(session.doctorId, prescriptionId),
      ]);

      let nextRunDetail: AgentRunDetail | null = null;
      if (nextPrescription.last_review_run_id) {
        try {
          nextRunDetail = await session.api.getAgentRun(session.doctorId, nextPrescription.last_review_run_id);
        } catch {
          nextRunDetail = null;
        }
      }

      setPrescription(nextPrescription);
      setPatient(nextPatient);
      setMedications(nextMedications);
      setAlerts(nextAlerts);
      setRunDetail(nextRunDetail);
      setReview(null);
      setActionError(null);
      setError(null);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to load the prescription workspace.");
    } finally {
      setLoading(false);
    }
  }, [prescriptionId, session.api, session.doctorId, session.error, session.loading]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    // An empty draft has nothing to review yet — the editor is the primary
    // (only) action, so open it automatically rather than hiding it behind
    // "Modify prescription". Once items exist, editing becomes secondary.
    if (prescription && prescription.items.length === 0) {
      setShowEditor(true);
    }
  }, [prescription]);

  const blockers = prescription ? finalisationBlockers(prescription, alerts) : [];
  const finaliseAllowed = prescription ? canFinalisePrescription(prescription, alerts) : false;
  const immutablePrescription =
    prescription ? ["FINALISED", "PHARMACY_REVIEW", "PHARMACY_HELD", "MODIFICATION_REQUESTED", "READY_TO_DISPENSE", "DISPENSED", "CANCELLED"].includes(prescription.status) : false;
  const traceRunId = review?.run_id ?? prescription?.last_review_run_id ?? runDetail?.run_id ?? null;

  const queueItems: ReviewQueueItem[] = useMemo(() => {
    return (session.dashboard?.recent_prescriptions ?? []).map((entry) => ({
      id: entry.id,
      href: `/doctor/prescriptions/${entry.id}`,
      title: entry.patient_name,
      subtitle: `Prescription #${entry.id} · ${prescriptionWorkflowLabel(entry.status)}`,
      flagged: entry.blocking_alert_count > 0,
      active: entry.id === prescriptionId,
    }));
  }, [session.dashboard, prescriptionId]);

  async function addItem() {
    if (!session.doctorId || !prescription) return;
    setSavingItem(true);
    setActionError(null);
    try {
      await session.api.addPrescriptionItem(session.doctorId, prescription.id, newItem);
      setNewItem(emptyDraft);
      await loadWorkspace();
    } catch (saveError) {
      setActionError(saveError instanceof Error ? saveError.message : "Unable to add the prescription item.");
    } finally {
      setSavingItem(false);
    }
  }

  async function updateItem(itemId: number) {
    if (!session.doctorId || !prescription) return;
    setSavingItem(true);
    setActionError(null);
    try {
      await session.api.updatePrescriptionItem(session.doctorId, prescription.id, itemId, editingDraft);
      setEditingItemId(null);
      await loadWorkspace();
    } catch (saveError) {
      setActionError(saveError instanceof Error ? saveError.message : "Unable to update the prescription item.");
    } finally {
      setSavingItem(false);
    }
  }

  async function deleteItem(itemId: number) {
    if (!session.doctorId || !prescription) return;
    setSavingItem(true);
    setActionError(null);
    try {
      await session.api.deletePrescriptionItem(session.doctorId, prescription.id, itemId);
      await loadWorkspace();
    } catch (saveError) {
      setActionError(saveError instanceof Error ? saveError.message : "Unable to remove the prescription item.");
    } finally {
      setSavingItem(false);
    }
  }

  async function runReview(forceRefresh = false) {
    if (!session.doctorId || !prescription) return;
    setReviewing(true);
    setActionError(null);
    try {
      const nextReview = await session.api.reviewPrescription(session.doctorId, prescription.id, forceRefresh);
      setReview(nextReview);
      await loadWorkspace();
      if (nextReview.run_id) {
        const detail = await session.api.getAgentRun(session.doctorId, nextReview.run_id);
        setRunDetail(detail);
      }
    } catch (reviewError) {
      setActionError(reviewError instanceof Error ? reviewError.message : "Unable to run the MedX safety review.");
    } finally {
      setReviewing(false);
    }
  }

  async function acknowledgeAlert(alertId: number) {
    if (!session.doctorId) return;
    setActionError(null);
    try {
      await session.api.acknowledgeAlert(session.doctorId, alertId, "Doctor acknowledged prototype alert.");
      setDecisionAlert(null);
      await loadWorkspace();
    } catch (ackError) {
      setActionError(ackError instanceof Error ? ackError.message : "Unable to acknowledge the alert.");
    }
  }

  async function submitOverride(alertId: number, reasonCode: string, reasonText: string) {
    if (!session.doctorId) return;
    setActionError(null);
    if (!reasonCode.trim() || !reasonText.trim()) {
      setActionError("Both a reason code and reason text are required to override.");
      return;
    }
    try {
      await session.api.overrideAlert(session.doctorId, alertId, {
        decision: "CONTINUE_WITH_OVERRIDE",
        reason_code: reasonCode,
        reason_text: reasonText,
      });
      setDecisionAlert(null);
      await loadWorkspace();
    } catch (overrideError) {
      setActionError(overrideError instanceof Error ? overrideError.message : "Unable to override the alert.");
    }
  }

  async function finalisePrescription() {
    if (!session.doctorId || !prescription) return;
    const confirmed = window.confirm(
      "Finalise this prototype prescription? The record will become read-only through the Stage 1 workflow."
    );
    if (!confirmed) return;

    setFinalising(true);
    setActionError(null);
    try {
      const nextPrescription = await session.api.finalisePrescription(
        session.doctorId,
        prescription.id,
        "Prototype finalisation confirmed by clinician."
      );
      setPrescription(nextPrescription);
      await loadWorkspace();
    } catch (finaliseError) {
      setActionError(finaliseError instanceof Error ? finaliseError.message : "Unable to finalise the prescription.");
    } finally {
      setFinalising(false);
    }
  }

  if (session.loading || loading) {
    return <LoadingState title="Opening prescription workspace" message="Fetching the prescription, patient context, medication catalogue, alerts, and trace history." />;
  }

  if (error) {
    return <ErrorState title="Prescription workspace unavailable" message={error} actionLabel="Retry" onRetry={() => void loadWorkspace()} />;
  }

  if (!prescription || !patient) {
    return <ErrorState title="Prescription not found" message="The requested prescription could not be loaded from the clinical API." />;
  }

  const activeMedicationNames = patient.active_medications.map((entry) => `${entry.name} ${entry.dose ?? ""}`.trim());
  const proposedOrderNames = prescription.items.map((item) => {
    const medication = medications.find((entry) => entry.id === item.medication_id);
    return `${medication?.generic_name ?? `Medication #${item.medication_id}`} ${item.dose}${item.unit} · ${item.frequency}`;
  });
  const clinicalWarnings = patientClinicalWarnings(patient);
  const modifiers = clinicalWarnings.length > 0 ? clinicalWarnings : patient.diagnoses.slice(0, 3);
  const decisionAlertMissingEvidence = decisionAlert ? alertMissingEvidence(decisionAlert) : [];
  const anyAlertNeedsEvidence = alerts.some((alert) => alertMissingEvidence(alert).length > 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-clinical-border bg-clinical-canvas px-4 py-3 sm:px-6">
        <PatientContextHeader
          patient={patient}
          statusTag={{ tone: clinicalTagTone(statusTone(prescription.status)), label: prescriptionWorkflowLabel(prescription.status) }}
          recordHref={`/doctor/patients/${patient.id}`}
          dense
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
        <aside className="hidden w-[280px] shrink-0 overflow-y-auto border-r border-clinical-border bg-clinical-surface/60 p-3 lg:block">
          <p className="px-1 pb-2 font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
            Review queue
          </p>
          <ReviewQueue items={queueItems} emptyLabel="No prescriptions in this prototype session yet." />
        </aside>

        <div className="min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-5 xl:overflow-y-auto">
          {actionError ? (
            <div className="mb-4 rounded border border-clinical-critical/25 bg-clinical-critical/10 px-4 py-3 text-sm text-clinical-critical">
              {actionError}
            </div>
          ) : null}

          <div className="clinical-surface p-5">
            <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">Clinical risk relationship</p>
            <div className="mt-3">
              <RiskRelationship activeTherapy={activeMedicationNames} proposedOrder={proposedOrderNames} modifiers={modifiers} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={reviewing || immutablePrescription}
                onClick={() => void runReview(false)}
                className={clinicalButtonPrimary}
              >
                {reviewing ? "Running MedX Safety Review..." : "Run MedX Safety Review"}
              </button>
              <button type="button" onClick={() => setShowEditor((current) => !current)} className={clinicalButtonSecondary}>
                {showEditor ? "Hide prescription editor" : "Modify prescription"}
              </button>
              {traceRunId ? (
                <Link href={`/agent-trace?runId=${encodeURIComponent(traceRunId)}`} className="inline-flex items-center text-sm font-semibold text-clinical-blue hover:underline">
                  Open Agent Trace
                </Link>
              ) : null}
            </div>
          </div>

          {showEditor ? (
            <div className="clinical-surface mt-4 p-5">
              <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">Prescription editor</p>
              <div className="mt-3 space-y-3">
                {prescription.items.map((item) => {
                  const medication = medications.find((entry) => entry.id === item.medication_id);
                  const isEditing = editingItemId === item.id;
                  return (
                    <div key={item.id} className="rounded border border-clinical-border bg-clinical-canvas p-4">
                      {isEditing ? (
                        <ItemEditor
                          draft={editingDraft}
                          medications={medications}
                          onChange={setEditingDraft}
                          onCancel={() => setEditingItemId(null)}
                          onSubmit={() => void updateItem(item.id)}
                          busy={savingItem}
                        />
                      ) : (
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold text-clinical-ink">{medication?.generic_name ?? `Medication #${item.medication_id}`}</p>
                            <p className="mt-1 text-sm text-clinical-muted">
                              {item.dose} {item.unit} &middot; {item.frequency} &middot; {item.duration} &middot; {item.route}
                            </p>
                            {item.instructions ? <p className="mt-2 text-sm text-clinical-ink/80">{item.instructions}</p> : null}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={immutablePrescription}
                              onClick={() => {
                                setEditingItemId(item.id);
                                setEditingDraft({
                                  medication_id: item.medication_id,
                                  dose: item.dose,
                                  unit: item.unit,
                                  frequency: item.frequency,
                                  duration: item.duration,
                                  route: item.route,
                                  instructions: item.instructions,
                                });
                              }}
                              className={`${clinicalButtonSecondary} px-3 py-1.5 text-xs`}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={immutablePrescription || savingItem}
                              onClick={() => void deleteItem(item.id)}
                              className="rounded border border-clinical-critical/35 bg-clinical-critical/10 px-3 py-1.5 text-xs font-semibold text-clinical-critical transition hover:border-clinical-critical/70 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 rounded border border-dashed border-clinical-border bg-clinical-canvas p-4">
                <p className="text-sm font-semibold text-clinical-ink">Add prescription item</p>
                <div className="mt-4">
                  <ItemEditor draft={newItem} medications={medications} onChange={setNewItem} onSubmit={() => void addItem()} busy={savingItem} />
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <p className="mb-2 font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">Findings</p>
            <FindingsPanel alerts={alerts} onSelect={setDecisionAlert} onOpenEvidence={setEvidenceAlert} />
          </div>

          {showEvidenceForm ? (
            <div className="mt-4">
              <PrototypeRenalEvidenceForm
                patientId={patient.id}
                doctorId={session.doctorId ?? 0}
                onSubmit={(payload) => {
                  if (!session.doctorId) {
                    throw new ClinicalApiError(400, "Prototype doctor bootstrap is not complete yet.");
                  }
                  return session.api.submitPrototypeRenalEvidence(session.doctorId, patient.id, payload);
                }}
                onCompleted={async (response) => {
                  setPatient(response.patient);
                  setShowEvidenceForm(false);
                  await loadWorkspace();
                }}
              />
            </div>
          ) : null}
        </div>

        <aside className="w-full shrink-0 border-t border-clinical-border bg-clinical-surface/40 p-4 xl:w-[340px] xl:overflow-y-auto xl:border-l xl:border-t-0">
          <div className="rounded-[14px] border border-clinical-border bg-clinical-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-clinical-ink">Finalisation</p>
              <Tag tone={finaliseAllowed ? "verified" : "warning"}>{finaliseAllowed ? "Ready" : "Blocked"}</Tag>
            </div>
            <div className="mt-3 space-y-2">
              {blockers.length === 0 ? (
                <p className="text-xs leading-5 text-clinical-ink/80">
                  Ready for doctor finalisation. Pharmacy verification is a separate downstream state.
                </p>
              ) : (
                blockers.map((reason) => (
                  <p key={reason} className="text-xs leading-5 text-clinical-warning">
                    {reason}
                  </p>
                ))
              )}
            </div>
            <button
              type="button"
              disabled={!finaliseAllowed || finalising}
              onClick={() => void finalisePrescription()}
              className={`${clinicalButtonPrimary} mt-4 w-full`}
            >
              {prescription.status === "FINALISED" ? "Prescription finalised" : finalising ? "Finalising..." : "Finalise prescription"}
            </button>
          </div>

          {!showEvidenceForm && anyAlertNeedsEvidence ? (
            <button
              type="button"
              onClick={() => setShowEvidenceForm(true)}
              className="mt-3 w-full rounded border border-clinical-blue/35 bg-clinical-blue/5 px-4 py-2.5 text-sm font-semibold text-clinical-blue transition hover:border-clinical-blue/70"
            >
              Provide missing evidence
            </button>
          ) : null}

          <div className="mt-4 rounded-[14px] border border-clinical-border bg-clinical-surface p-4">
            <p className="text-sm font-semibold text-clinical-ink">Review status</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Tag tone={review?.finalisation_blocked ? "warning" : traceRunId ? "verified" : "muted"}>
                {review?.finalisation_blocked ? "Finalisation blocked" : traceRunId ? "Review complete" : "Not yet reviewed"}
              </Tag>
              {traceRunId ? <Tag tone="blue">{traceRunId}</Tag> : null}
            </div>
            {review?.explanation ? <p className="mt-2.5 text-xs leading-5 text-clinical-ink/80">{review.explanation}</p> : null}
          </div>

          <div className="mt-4">
            <p className="mb-2 text-sm font-semibold text-clinical-ink">Recent activity</p>
            <ActivityPanel
              items={alerts.map((alert) => ({
                id: alert.id,
                title: alert.title,
                subtitle: alert.status,
                statusTag: { tone: clinicalTagTone(statusTone(prescription.status)), label: alert.severity },
              }))}
              maxVisible={3}
              viewAllHref={traceRunId ? `/agent-trace?runId=${encodeURIComponent(traceRunId)}` : undefined}
              viewAllLabel="Open Agent Trace"
              emptyLabel="No findings recorded yet."
            />
          </div>
        </aside>
      </div>

      <DecisionPanel
        open={decisionAlert !== null}
        onClose={() => setDecisionAlert(null)}
        alert={decisionAlert}
        missingEvidence={decisionAlertMissingEvidence}
        busy={reviewing || finalising}
        actionError={actionError}
        onAcknowledge={() => decisionAlert && void acknowledgeAlert(decisionAlert.id)}
        onOverride={(reasonCode, reasonText) => decisionAlert && void submitOverride(decisionAlert.id, reasonCode, reasonText)}
        onProvideEvidence={() => {
          setDecisionAlert(null);
          setShowEvidenceForm(true);
        }}
      />

      <EvidenceDrawer
        open={evidenceAlert !== null}
        onClose={() => setEvidenceAlert(null)}
        title={evidenceAlert?.title ?? "Technical proof"}
        subtitle={evidenceAlert ? `Prescription #${evidenceAlert.prescription_id}` : undefined}
        tabs={
          evidenceAlert
            ? [
                {
                  id: "summary",
                  label: "Summary",
                  content: (
                    <div className="space-y-3 text-sm leading-6 text-clinical-ink/85">
                      <p>{evidenceAlert.clinician_explanation}</p>
                      <p className="text-clinical-muted">{evidenceAlert.technical_reason}</p>
                    </div>
                  ),
                },
                {
                  id: "findings",
                  label: "Agent findings",
                  content: (
                    <dl className="space-y-3 text-sm">
                      <Row label="Alert type" value={evidenceAlert.alert_type} />
                      <Row label="Recommendation" value={evidenceAlert.recommendation} />
                      <Row label="Confidence" value={`${Math.round(evidenceAlert.confidence * 100)}%`} />
                      <Row label="Review run" value={evidenceAlert.review_run_id ?? "Unavailable"} />
                    </dl>
                  ),
                },
                {
                  id: "evidence",
                  label: "Evidence & lineage",
                  content: <RawPayloadView data={evidenceAlert.evidence_source} />,
                },
                {
                  id: "audit",
                  label: "Audit metadata",
                  content: (
                    <dl className="space-y-3 text-sm">
                      <Row label="Status" value={evidenceAlert.status} />
                      <Row label="Blocking" value={evidenceAlert.is_blocking ? "Yes" : "No"} />
                      <Row label="Created" value={new Date(evidenceAlert.created_at).toLocaleString()} />
                      <Row
                        label="Limitations"
                        value={alertEvidenceSummary(evidenceAlert).limitations.join("; ") || "None recorded"}
                      />
                    </dl>
                  ),
                },
                { id: "raw", label: "Raw payload", content: <RawPayloadView data={evidenceAlert} /> },
              ]
            : []
        }
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-clinical-border pb-2.5">
      <dt className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.1em] text-clinical-muted">{label}</dt>
      <dd className="mt-1 text-clinical-ink/90">{value}</dd>
    </div>
  );
}

function ItemEditor({
  draft,
  medications,
  onChange,
  onSubmit,
  onCancel,
  busy,
}: {
  draft: ItemDraft;
  medications: MedicationSummary[];
  onChange: (draft: ItemDraft) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  busy?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Medication</span>
          <select
            aria-label="Medication"
            value={draft.medication_id}
            onChange={(event) => onChange({ ...draft, medication_id: Number(event.target.value) })}
            className={clinicalInput}
          >
            <option value={0}>Select medication</option>
            {medications.map((medication) => (
              <option key={medication.id} value={medication.id}>
                {medication.generic_name} ({medication.strength})
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Dose</span>
          <input aria-label="Dose" value={draft.dose} onChange={(event) => onChange({ ...draft, dose: event.target.value })} className={clinicalInput} />
        </label>
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Unit</span>
          <input aria-label="Unit" value={draft.unit} onChange={(event) => onChange({ ...draft, unit: event.target.value })} className={clinicalInput} />
        </label>
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Route</span>
          <input aria-label="Route" value={draft.route} onChange={(event) => onChange({ ...draft, route: event.target.value })} className={clinicalInput} />
        </label>
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Frequency</span>
          <input aria-label="Frequency" value={draft.frequency} onChange={(event) => onChange({ ...draft, frequency: event.target.value })} className={clinicalInput} />
        </label>
        <label className="block">
          <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Duration</span>
          <input aria-label="Duration" value={draft.duration} onChange={(event) => onChange({ ...draft, duration: event.target.value })} className={clinicalInput} />
        </label>
      </div>
      <label className="block">
        <span className="mb-2 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">Instructions</span>
        <textarea
          aria-label="Instructions"
          rows={3}
          value={draft.instructions}
          onChange={(event) => onChange({ ...draft, instructions: event.target.value })}
          className={clinicalInput}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || draft.medication_id === 0 || !draft.dose || !draft.frequency || !draft.duration || !draft.route}
          onClick={onSubmit}
          className={clinicalButtonPrimary}
        >
          {busy ? "Saving..." : "Save item"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className={clinicalButtonSecondary}>
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  );
}
