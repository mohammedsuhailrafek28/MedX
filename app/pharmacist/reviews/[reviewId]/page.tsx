"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ActivityPanel } from "@/components/clinical/ActivityPanel";
import { ActorIcon } from "@/components/clinical/ActorIcon";
import { EvidenceDrawer, RawPayloadView } from "@/components/clinical/EvidenceDrawer";
import { FindingsPanel } from "@/components/clinical/FindingsPanel";
import { PatientContextHeader } from "@/components/clinical/PatientContextHeader";
import { RiskRelationship } from "@/components/clinical/RiskRelationship";
import { Tag } from "@/components/clinical/Tag";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { usePharmacySession } from "@/components/pharmacy/PharmacyProvider";
import type { AuditTimeline, ClinicalAlert, PharmacyReviewDetail } from "@/lib/clinical-api";
import { clinicalInput, clinicalTagTone, deriveActorKind, pharmacyReviewTone, prescriptionWorkflowLabel } from "@/lib/clinical-ui";

type PharmacyActionKey = "start" | "approve" | "ready" | "hold" | "modify" | "dispense" | "near_miss";

export default function PharmacistReviewPage() {
  const params = useParams<{ reviewId: string }>();
  const reviewId = Number.parseInt(params?.reviewId ?? "", 10);
  const session = usePharmacySession();
  const [detail, setDetail] = useState<PharmacyReviewDetail | null>(null);
  const [timeline, setTimeline] = useState<AuditTimeline | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeAction, setActiveAction] = useState<PharmacyActionKey | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [holdReason, setHoldReason] = useState("Unsafe to dispense pending pharmacist review.");
  const [interventionReason, setInterventionReason] = useState("renal_adjustment");
  const [interventionDescription, setInterventionDescription] = useState("Renal or medication-safety concern recorded by pharmacy.");
  const [nearMissDescription, setNearMissDescription] = useState("Potential harm prevented before dispensing.");
  const [acknowledgementReason, setAcknowledgementReason] = useState("Pharmacist reviewed the high-risk override and accepts the next action responsibility.");

  const load = useCallback(async () => {
    if (!session.pharmacistId || !Number.isFinite(reviewId)) return;
    try {
      const nextDetail = await session.api.getPharmacyReview(session.pharmacistId, reviewId);
      const nextTimeline = await session.api.getAuditTimeline(session.pharmacistId, nextDetail.prescription.id);
      setDetail(nextDetail);
      setTimeline(nextTimeline);
      setError(null);
      await session.refreshQueue();
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to load pharmacist review.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId, session.pharmacistId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => Promise<unknown>) {
    try {
      setSaving(true);
      await fn();
      setActiveAction(null);
      await load();
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to record pharmacist action.");
    } finally {
      setSaving(false);
    }
  }

  const evidenceAlert: ClinicalAlert | null = useMemo(() => detail?.alerts[0] ?? null, [detail]);

  if ((session.loading && !detail) || !Number.isFinite(reviewId)) {
    return <LoadingState title="Loading pharmacist review" message="Fetching patient context, doctor actions, and agent trace from the clinical API." />;
  }
  if (error && !detail) {
    return <ErrorState title="Pharmacist review unavailable" message={error} actionLabel="Retry" onRetry={() => void load()} />;
  }
  if (!detail) {
    return <ErrorState title="Review not found" message="The requested pharmacist review could not be loaded from the clinical API." />;
  }

  const highRiskOverride = detail.alerts.some(
    (alert) => alert.status === "OVERRIDDEN" && ["HIGH", "CRITICAL"].includes(alert.severity)
  );

  const activeMedicationNames = detail.patient.active_medications.map((entry) => `${String(entry.name ?? "Unknown")} ${entry.dose ?? ""}`.trim());
  const prescribedNames = detail.prescription.items.map((item) => `Medication #${item.medication_id} · ${item.dose}${item.unit} · ${item.frequency}`);
  const modifiers = highRiskOverride ? [...detail.patient.diagnoses.slice(0, 2), "Doctor override recorded"] : detail.patient.diagnoses.slice(0, 3);

  const activityItems = [
    ...detail.interventions.map((entry) => ({
      id: `intervention-${entry.id}`,
      title: entry.reason_code,
      subtitle: entry.description,
      statusTag: { tone: "warning" as const, label: entry.intervention_type },
    })),
    ...detail.near_misses.map((entry) => ({
      id: `near-miss-${entry.id}`,
      title: entry.event_type,
      subtitle: entry.description,
      statusTag: { tone: "critical" as const, label: entry.outcome_status },
    })),
    ...detail.local_learning_evidence.map((entry) => ({
      id: `evidence-${entry.id}`,
      title: entry.alert_type || "Local learning evidence",
      subtitle: `Pharmacist action: ${entry.pharmacist_action || "Not recorded"}`,
      statusTag: { tone: entry.near_miss_label ? ("critical" as const) : ("verified" as const), label: entry.outcome_label },
    })),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-clinical-border bg-clinical-canvas px-4 py-3 sm:px-6">
        <PatientContextHeader
          patient={detail.patient}
          statusTag={{ tone: clinicalTagTone(pharmacyReviewTone(detail.review.status)), label: detail.review.status }}
          dense
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
        <div className="min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-5 xl:overflow-y-auto">
          {error ? (
            <div className="mb-4 rounded border border-clinical-critical/30 bg-clinical-critical/10 px-4 py-3 text-sm text-clinical-critical">{error}</div>
          ) : null}
          {highRiskOverride ? (
            <div className="mb-4 rounded border border-clinical-warning/30 bg-clinical-warning/10 px-4 py-3 text-sm text-clinical-ink">
              High-risk override acknowledgement required before dispensing.
            </div>
          ) : null}

          <div className="clinical-surface p-5">
            <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">Clinical risk relationship</p>
            <div className="mt-3">
              <RiskRelationship activeTherapy={activeMedicationNames} proposedOrder={prescribedNames} modifiers={modifiers} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {detail.agent_run ? (
                <Link href={`/agent-trace?runId=${encodeURIComponent(detail.agent_run.run_id)}`} className="inline-flex items-center text-sm font-semibold text-clinical-blue hover:underline">
                  Open Agent Trace
                </Link>
              ) : null}
              {evidenceAlert ? (
                <button type="button" onClick={() => setEvidenceOpen(true)} className="text-sm font-semibold text-clinical-muted transition hover:text-clinical-blue">
                  View technical proof
                </button>
              ) : null}
            </div>
          </div>

          {detail.doctor_overrides.length > 0 ? (
            <div className="clinical-surface mt-4 p-5">
              <p className="text-sm font-semibold text-clinical-ink">Doctor decision</p>
              <div className="mt-2 space-y-2">
                {detail.doctor_overrides.map((override) => (
                  <div key={override.id} className="rounded border border-clinical-border bg-clinical-canvas px-3 py-2.5 text-sm text-clinical-ink/85">
                    <span className="font-semibold">{override.reason_code}:</span> {override.reason_text}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <p className="mb-2 font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">Findings</p>
            <FindingsPanel alerts={detail.alerts} onSelect={() => setEvidenceOpen(true)} onOpenEvidence={() => setEvidenceOpen(true)} />
          </div>

          <div className="clinical-surface mt-4 p-5">
            <p className="text-sm font-semibold text-clinical-ink">Pharmacist actions</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ActionButton label="Start review" tone="navy" onClick={() => void confirmAction("start")} active={false} disabled={saving} />
              <ActionButton label="Approve" tone="blue" onClick={() => setActiveAction((current) => (current === "approve" ? null : "approve"))} active={activeAction === "approve"} disabled={saving} />
              <ActionButton label="Mark ready to dispense" tone="verified" onClick={() => setActiveAction((current) => (current === "ready" ? null : "ready"))} active={activeAction === "ready"} disabled={saving} />
              <ActionButton label="Hold prescription" tone="warning" onClick={() => setActiveAction((current) => (current === "hold" ? null : "hold"))} active={activeAction === "hold"} disabled={saving} />
              <ActionButton label="Request modification" tone="critical" onClick={() => setActiveAction((current) => (current === "modify" ? null : "modify"))} active={activeAction === "modify"} disabled={saving} />
              <ActionButton label="Mark dispensed" tone="outline" onClick={() => setActiveAction((current) => (current === "dispense" ? null : "dispense"))} active={activeAction === "dispense"} disabled={saving} />
              <ActionButton label="Record near miss" tone="outline" onClick={() => setActiveAction((current) => (current === "near_miss" ? null : "near_miss"))} active={activeAction === "near_miss"} disabled={saving} />
            </div>

            {activeAction ? (
              <div className="mt-4 rounded-[12px] border border-clinical-border bg-clinical-canvas p-4">
                {activeAction === "start" ? (
                  <p className="text-sm text-clinical-ink/85">Start the pharmacist review for this prescription.</p>
                ) : activeAction === "hold" ? (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-clinical-muted">Hold reason</span>
                    <textarea className={`${clinicalInput} min-h-24`} value={holdReason} onChange={(event) => setHoldReason(event.target.value)} />
                  </label>
                ) : activeAction === "modify" ? (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-clinical-muted">Reason code</span>
                      <input className={clinicalInput} value={interventionReason} onChange={(event) => setInterventionReason(event.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-clinical-muted">Description</span>
                      <textarea className={`${clinicalInput} min-h-20`} value={interventionDescription} onChange={(event) => setInterventionDescription(event.target.value)} />
                    </label>
                  </div>
                ) : activeAction === "near_miss" ? (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-clinical-muted">Near-miss description</span>
                    <textarea className={`${clinicalInput} min-h-24`} value={nearMissDescription} onChange={(event) => setNearMissDescription(event.target.value)} />
                  </label>
                ) : (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-clinical-muted">Acknowledgement</span>
                    <textarea className={`${clinicalInput} min-h-24`} value={acknowledgementReason} onChange={(event) => setAcknowledgementReason(event.target.value)} />
                  </label>
                )}

                <div className="mt-3 flex gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void confirmAction(activeAction)}
                    className="rounded border border-clinical-blue bg-clinical-blue px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1557C9] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Confirm"}
                  </button>
                  <button type="button" onClick={() => setActiveAction(null)} className="rounded border border-clinical-border px-4 py-2 text-sm font-semibold text-clinical-muted transition hover:text-clinical-ink">
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="w-full shrink-0 border-t border-clinical-border bg-clinical-surface/40 p-4 xl:w-[340px] xl:overflow-y-auto xl:border-l xl:border-t-0">
          <div className="rounded-[14px] border border-clinical-border bg-clinical-surface p-4">
            <p className="text-sm font-semibold text-clinical-ink">Review status</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Tag tone={clinicalTagTone(pharmacyReviewTone(detail.review.status))}>{detail.review.status}</Tag>
              <Tag tone="muted">Doctor #{detail.prescription.doctor_id}</Tag>
            </div>
            <p className="mt-2 text-xs text-clinical-muted">Prescription: {prescriptionWorkflowLabel(detail.prescription.status)}</p>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-sm font-semibold text-clinical-ink">Recent activity</p>
            <ActivityPanel items={activityItems} maxVisible={5} emptyLabel="No interventions, near misses, or local learning evidence recorded yet." />
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-clinical-ink">Audit timeline</p>
              <button type="button" onClick={() => setEvidenceOpen(true)} className="text-xs font-semibold text-clinical-blue hover:underline">
                View all
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {(timeline?.events ?? []).slice(0, 4).map((event, index) => (
                <div key={`${event.timestamp}-${index}`} className="rounded-[10px] border border-clinical-border bg-clinical-canvas px-3 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <ActorIcon kind={deriveActorKind(event.event_type)} className="text-clinical-muted" />
                    <p className="truncate text-xs font-semibold text-clinical-ink">{event.title}</p>
                  </div>
                  <p className="mt-1 truncate text-xs text-clinical-muted">{event.detail}</p>
                </div>
              ))}
              {(timeline?.events.length ?? 0) === 0 ? <p className="text-sm text-clinical-muted">No audit events recorded yet.</p> : null}
            </div>
          </div>
        </aside>
      </div>

      <EvidenceDrawer
        open={evidenceOpen}
        onClose={() => setEvidenceOpen(false)}
        title={`Prescription #${detail.prescription.id}`}
        subtitle={detail.patient.name}
        tabs={[
          {
            id: "summary",
            label: "Summary",
            content: (
              <div className="space-y-3 text-sm leading-6 text-clinical-ink/85">
                {evidenceAlert ? (
                  <>
                    <p>{evidenceAlert.clinician_explanation}</p>
                    <p className="text-clinical-muted">{evidenceAlert.technical_reason}</p>
                  </>
                ) : (
                  <p className="text-clinical-muted">No active findings for this prescription.</p>
                )}
              </div>
            ),
          },
          {
            id: "audit",
            label: "Audit timeline",
            content: (
              <div className="space-y-2.5">
                {(timeline?.events ?? []).map((event, index) => (
                  <div key={`${event.timestamp}-${index}`} className="rounded border border-clinical-border bg-clinical-canvas px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ActorIcon kind={deriveActorKind(event.event_type)} className="text-clinical-muted" />
                      <Tag tone="muted">{event.event_type}</Tag>
                      <Tag tone={event.priority === "CRITICAL" ? "critical" : event.priority === "HIGH" ? "warning" : "blue"}>{event.priority}</Tag>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-clinical-ink">{event.title}</p>
                    <p className="mt-0.5 text-xs text-clinical-muted">{event.detail}</p>
                  </div>
                ))}
              </div>
            ),
          },
          { id: "raw", label: "Raw payload", content: <RawPayloadView data={detail} /> },
        ]}
      />
    </div>
  );

  async function confirmAction(action: PharmacyActionKey) {
    if (!session.pharmacistId || !detail) return;
    if (action === "start") {
      await act(() => session.api.startPharmacyReview(session.pharmacistId ?? 0, detail.review.id));
    } else if (action === "approve") {
      await act(() =>
        session.api.approvePharmacyReview(session.pharmacistId ?? 0, detail.review.id, {
          notes: "Prototype pharmacist approval.",
          acknowledgement_reason: acknowledgementReason,
        })
      );
    } else if (action === "ready") {
      await act(() =>
        session.api.readyToDispense(session.pharmacistId ?? 0, detail.review.id, {
          notes: "Ready to dispense.",
          acknowledgement_reason: acknowledgementReason,
        })
      );
    } else if (action === "hold") {
      await act(() => session.api.holdPharmacyReview(session.pharmacistId ?? 0, detail.review.id, { reason: holdReason, notes: holdReason }));
    } else if (action === "modify") {
      await act(async () => {
        const intervention = await session.api.createPharmacistIntervention(session.pharmacistId ?? 0, detail.review.id, {
          pharmacist_review_id: detail.review.id,
          prescription_id: detail.prescription.id,
          alert_id: detail.alerts[0]?.id ?? null,
          intervention_type: "DRUG_INTERACTION",
          severity: detail.alerts[0]?.severity ?? "HIGH",
          reason_code: interventionReason,
          description: interventionDescription,
          recommended_change: "Use a safer alternative or request clarification.",
          doctor_contacted: true,
          accepted_by_doctor: null,
        });
        await session.api.requestPharmacyModification(session.pharmacistId ?? 0, detail.review.id, {
          reason_code: interventionReason,
          requested_change: "Doctor modification requested by pharmacy.",
          notes: interventionDescription,
          alert_id: detail.alerts[0]?.id ?? null,
          intervention_id: intervention.id,
        });
      });
    } else if (action === "dispense") {
      await act(() =>
        session.api.dispenseReview(session.pharmacistId ?? 0, detail.review.id, {
          notes: "Dispensed by pharmacy.",
          acknowledgement_reason: acknowledgementReason,
        })
      );
    } else if (action === "near_miss") {
      await act(() =>
        session.api.createNearMiss(session.pharmacistId ?? 0, detail.review.id, {
          hospital_id: detail.review.hospital_id,
          patient_id: detail.patient.id,
          prescription_id: detail.prescription.id,
          pharmacist_review_id: detail.review.id,
          alert_id: detail.alerts[0]?.id ?? null,
          event_type: detail.alerts[0]?.alert_type ?? "manual_near_miss",
          severity: detail.alerts[0]?.severity ?? "HIGH",
          detection_source: "PHARMACIST_REVIEW",
          description: nearMissDescription,
          potential_harm: "Potential patient harm prevented in prototype pharmacy review.",
          prevented_action: "Held before dispensing.",
          contributing_factors: ["prototype_review"],
          outcome_status: "HARM_PREVENTED",
          learning_status: "PENDING",
        })
      );
    }
  }
}

const ACTION_TONE_CLASS: Record<string, string> = {
  navy: "border-clinical-navy bg-clinical-navy text-white hover:bg-clinical-blue",
  blue: "border-clinical-blue bg-clinical-blue text-white hover:bg-[#1557C9]",
  verified: "border-clinical-verified bg-clinical-verified text-white hover:bg-green-700",
  warning: "border-clinical-warning bg-clinical-warning text-white hover:bg-amber-700",
  critical: "border-clinical-critical bg-clinical-critical text-white hover:bg-red-700",
  outline: "border-clinical-border bg-clinical-surface text-clinical-ink hover:border-clinical-blue hover:text-clinical-blue",
};

function ActionButton({
  label,
  tone,
  onClick,
  active,
  disabled,
}: {
  label: string;
  tone: keyof typeof ACTION_TONE_CLASS;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-[9px] border px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        active ? "ring-2 ring-offset-1 ring-clinical-blue" : ""
      } ${ACTION_TONE_CLASS[tone]}`}
    >
      {label}
    </button>
  );
}
