"use client";

import { ClinicalSummaryCard } from "@/components/clinical/ClinicalSummaryCard";
import { Tag } from "@/components/clinical/Tag";
import { TechnicalProofDisclosure } from "@/components/clinical/TechnicalProofDisclosure";
import type { ClinicalAlert } from "@/lib/clinical-api";
import { alertEvidenceSummary, alertMissingEvidence, alertSeverityToClinical } from "@/lib/clinical-ui";

const buttonBase =
  "inline-flex items-center justify-center rounded border px-3.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Answers the Prescription Review screen's core questions for one finding:
 * what was detected, why it matters, what evidence backs it, and what the
 * doctor can do about it. Built on ClinicalSummaryCard (What happened / Why
 * it matters) so this page shares the same "why MedX flagged this" pattern
 * used elsewhere, with the raw evidence behind a TechnicalProofDisclosure.
 */
export function AlertCard({
  alert,
  onAcknowledge,
  onOverride,
  onRevise,
  onProvideEvidence,
  busy = false,
}: {
  alert: ClinicalAlert;
  busy?: boolean;
  onAcknowledge?: () => void;
  onOverride?: () => void;
  onRevise?: () => void;
  onProvideEvidence?: () => void;
}) {
  const evidenceSummary = alertEvidenceSummary(alert);
  const missingEvidence = alertMissingEvidence(alert);

  return (
    <ClinicalSummaryCard
      severity={alertSeverityToClinical(alert.severity)}
      severityLabel={alert.severity}
      heading={alert.title}
      meta={
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone={alert.status === "RESOLVED" ? "verified" : alert.status === "OVERRIDDEN" ? "blue" : "muted"}>
            {alert.status}
          </Tag>
          <Tag tone={alert.is_blocking ? "warning" : "verified"}>
            {alert.is_blocking ? "Blocks finalisation" : "Informational"}
          </Tag>
          <span className="text-xs text-clinical-muted">{Math.round(alert.confidence * 100)}% confidence</span>
        </div>
      }
      whatHappened={<p>{alert.clinician_explanation}</p>}
      whyItMatters={
        <div className="space-y-3">
          <p>{alert.technical_reason}</p>
          <p>
            <span className="font-semibold text-clinical-ink">Suggested next action:</span> {alert.recommendation}
          </p>
          {missingEvidence.length > 0 ? (
            <p>
              <span className="font-semibold text-clinical-ink">Missing evidence:</span> {missingEvidence.join(", ")}
            </p>
          ) : null}
        </div>
      }
      whatToDo={
        <div className="flex flex-wrap gap-3">
          {onAcknowledge ? (
            <button
              type="button"
              disabled={busy || ["RESOLVED", "OVERRIDDEN"].includes(alert.status)}
              onClick={onAcknowledge}
              className={`${buttonBase} border-clinical-border text-clinical-ink hover:border-clinical-blue hover:text-clinical-blue`}
            >
              Acknowledge
            </button>
          ) : null}
          {onRevise ? (
            <button
              type="button"
              disabled={busy}
              onClick={onRevise}
              className={`${buttonBase} border-clinical-teal/35 bg-clinical-teal/10 text-clinical-teal hover:border-clinical-teal/70`}
            >
              Revise prescription
            </button>
          ) : null}
          {onProvideEvidence && missingEvidence.length > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={onProvideEvidence}
              className={`${buttonBase} border-clinical-blue/35 bg-clinical-blue/10 text-clinical-blue hover:border-clinical-blue/70`}
            >
              Provide missing evidence
            </button>
          ) : null}
          {onOverride ? (
            <button
              type="button"
              disabled={busy || alert.status === "RESOLVED"}
              onClick={onOverride}
              className={`${buttonBase} border-clinical-warning/35 bg-clinical-warning/10 text-clinical-warning hover:border-clinical-warning/70`}
            >
              Override
            </button>
          ) : null}
        </div>
      }
      technicalProof={
        <TechnicalProofDisclosure
          label="View technical proof"
          data={{
            alert_type: alert.alert_type,
            technical_reason: alert.technical_reason,
            confidence: alert.confidence,
            recommendation: alert.recommendation,
            review_run_id: alert.review_run_id,
            simulated_federated_evidence: evidenceSummary.simulatedSource ? "simulated_federated_prototype" : null,
            limitations: evidenceSummary.limitations,
            evidence_source: alert.evidence_source,
          }}
        />
      }
    />
  );
}
