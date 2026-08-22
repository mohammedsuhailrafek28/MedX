"use client";

import { useEffect, useState } from "react";
import { Drawer } from "@/components/clinical/Drawer";
import { Tag } from "@/components/clinical/Tag";
import type { ClinicalAlert } from "@/lib/clinical-api";
import { alertSeverityToClinical, clinicalButtonPrimary, clinicalButtonSecondary, clinicalInput } from "@/lib/clinical-ui";

/**
 * Focused decision surface for one clinical finding: accept (acknowledge),
 * request the missing evidence MedX asked for, or override with a recorded
 * reason. Override's reason fields are revealed only once the clinician
 * chooses to override, instead of every control being permanently visible —
 * see CLAUDE.md "Doctor Decision" direction. Every action here maps 1:1 to
 * the existing alert-level API (acknowledge/override/provide-evidence); this
 * is a presentation change only, not a new capability.
 */
export function DecisionPanel({
  open,
  onClose,
  alert,
  missingEvidence,
  busy = false,
  actionError,
  onAcknowledge,
  onOverride,
  onProvideEvidence,
}: {
  open: boolean;
  onClose: () => void;
  alert: ClinicalAlert | null;
  missingEvidence: string[];
  busy?: boolean;
  actionError?: string | null;
  onAcknowledge: () => void;
  onOverride: (reasonCode: string, reasonText: string) => void;
  onProvideEvidence?: () => void;
}) {
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [reasonCode, setReasonCode] = useState("");
  const [reasonText, setReasonText] = useState("");

  useEffect(() => {
    if (open) {
      setShowOverrideForm(false);
      setReasonCode("");
      setReasonText("");
    }
  }, [open, alert?.id]);

  if (!alert) return null;

  const resolved = alert.status === "RESOLVED" || alert.status === "OVERRIDDEN";
  const severity = alertSeverityToClinical(alert.severity);

  return (
    <Drawer open={open} onClose={onClose} label={`Decision — ${alert.title}`}>
      <div className="flex items-start justify-between gap-4 border-b border-clinical-border px-6 py-5">
        <div className="min-w-0">
          <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.14em] text-clinical-warning">
            Clinical decision
          </p>
          <h2 className="mt-1.5 text-lg font-semibold leading-snug text-clinical-ink">{alert.title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close decision panel"
          className="shrink-0 rounded border border-clinical-border px-2.5 py-1.5 text-sm font-semibold text-clinical-muted transition hover:border-clinical-blue hover:text-clinical-blue"
        >
          Close
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone={severity === "critical" ? "critical" : severity === "warning" ? "warning" : "verified"}>{alert.severity}</Tag>
          <Tag tone={alert.status === "RESOLVED" ? "verified" : alert.status === "OVERRIDDEN" ? "blue" : "muted"}>{alert.status}</Tag>
          <span className="text-xs text-clinical-muted">{Math.round(alert.confidence * 100)}% confidence</span>
        </div>

        <p className="mt-4 text-sm leading-6 text-clinical-ink/90">{alert.clinician_explanation}</p>

        <div className="mt-4 rounded-[12px] border border-clinical-border bg-clinical-canvas p-4">
          <p className="text-xs font-semibold text-clinical-muted">Why MedX flagged this</p>
          <p className="mt-1.5 text-sm leading-6 text-clinical-ink/85">{alert.technical_reason}</p>
        </div>

        {missingEvidence.length > 0 ? (
          <div className="mt-4 rounded-[12px] border border-clinical-blue/25 bg-clinical-blue/5 p-4">
            <p className="text-xs font-semibold text-clinical-blue">Missing evidence</p>
            <p className="mt-1.5 text-sm leading-6 text-clinical-ink/85">{missingEvidence.join(", ")}</p>
          </div>
        ) : null}

        {actionError ? (
          <div className="mt-4 rounded border border-clinical-critical/25 bg-clinical-critical/10 px-4 py-3 text-sm text-clinical-critical">
            {actionError}
          </div>
        ) : null}

        {resolved ? (
          <div className="mt-6 rounded-[12px] border border-clinical-verified/25 bg-clinical-verified/10 px-4 py-3 text-sm text-clinical-ink">
            This finding is already {alert.status.toLowerCase()}. No further decision is required.
          </div>
        ) : !showOverrideForm ? (
          <div className="mt-6 flex flex-col gap-2.5">
            <button type="button" disabled={busy} onClick={onAcknowledge} className={clinicalButtonPrimary}>
              Accept recommendation
            </button>
            <div className="flex flex-wrap gap-2.5">
              {onProvideEvidence && missingEvidence.length > 0 ? (
                <button type="button" disabled={busy} onClick={onProvideEvidence} className={`${clinicalButtonSecondary} flex-1`}>
                  Provide missing evidence
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowOverrideForm(true)}
                className="flex-1 rounded border border-clinical-warning/35 bg-clinical-warning/10 px-4 py-2.5 text-sm font-semibold text-clinical-warning transition hover:border-clinical-warning/70 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Override with reason
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4 rounded-[12px] border border-clinical-warning/30 bg-clinical-warning/5 p-4">
            <p className="text-sm font-semibold text-clinical-ink">Override is clinician-owned. Enter a meaningful reason.</p>
            <label className="block">
              <span className="mb-1.5 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
                Reason code
              </span>
              <input aria-label="Reason code" value={reasonCode} onChange={(event) => setReasonCode(event.target.value)} className={clinicalInput} />
            </label>
            <label className="block">
              <span className="mb-1.5 block font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">
                Reason text
              </span>
              <textarea
                aria-label="Reason text"
                value={reasonText}
                onChange={(event) => setReasonText(event.target.value)}
                rows={4}
                className={clinicalInput}
              />
            </label>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busy || !reasonCode.trim() || !reasonText.trim()}
                onClick={() => onOverride(reasonCode, reasonText)}
                className="rounded border border-clinical-warning/40 bg-clinical-warning px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c26a04] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirm override
              </button>
              <button type="button" onClick={() => setShowOverrideForm(false)} className={clinicalButtonSecondary}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
