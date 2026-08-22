import { Tag } from "@/components/clinical/Tag";
import { alertSeverityToClinical } from "@/lib/clinical-ui";
import type { ClinicalAlert } from "@/lib/clinical-api";

const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-clinical-critical",
  warning: "bg-clinical-warning",
  verified: "bg-clinical-verified",
  neutral: "bg-clinical-muted",
};

/**
 * Compact findings list: severity, one-line title, status/source, and one
 * primary action per row ("Review") plus a secondary link into the evidence
 * drawer ("Proof") — replacing the previous pattern of one large
 * paragraph-heavy card per finding. See CLAUDE.md "Findings panel" and
 * "one primary task action" direction. Real ClinicalAlert records only.
 */
export function FindingsPanel({
  alerts,
  onSelect,
  onOpenEvidence,
}: {
  alerts: ClinicalAlert[];
  onSelect: (alert: ClinicalAlert) => void;
  onOpenEvidence: (alert: ClinicalAlert) => void;
}) {
  if (alerts.length === 0) {
    return (
      <div className="rounded-[14px] border border-clinical-border bg-clinical-canvas px-4 py-6 text-center text-sm text-clinical-muted">
        No findings are active for this prescription right now.
      </div>
    );
  }

  return (
    <div className="divide-y divide-clinical-border overflow-hidden rounded-[14px] border border-clinical-border">
      {alerts.map((alert) => {
        const severity = alertSeverityToClinical(alert.severity);
        const resolved = alert.status === "RESOLVED" || alert.status === "OVERRIDDEN";
        return (
          <div key={alert.id} className="flex flex-wrap items-center justify-between gap-3 bg-clinical-surface px-4 py-3.5">
            <div className="flex min-w-0 items-start gap-3">
              <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${SEVERITY_DOT[severity]}`} />
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-clinical-ink">{alert.title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-clinical-muted">
                  <span className="font-semibold uppercase tracking-[0.06em]">{alert.severity}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{alert.status}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{Math.round(alert.confidence * 100)}% confidence</span>
                  {alert.is_blocking && !resolved ? (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <Tag tone="warning">Blocks finalisation</Tag>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenEvidence(alert)}
                className="text-xs font-semibold text-clinical-muted transition hover:text-clinical-blue"
              >
                Proof
              </button>
              <button
                type="button"
                onClick={() => onSelect(alert)}
                className={`rounded-[9px] border px-3.5 py-1.5 text-xs font-semibold transition ${
                  resolved
                    ? "border-clinical-border text-clinical-muted hover:border-clinical-blue hover:text-clinical-blue"
                    : "border-clinical-blue bg-clinical-blue text-white hover:bg-[#1557C9]"
                }`}
              >
                Review
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

