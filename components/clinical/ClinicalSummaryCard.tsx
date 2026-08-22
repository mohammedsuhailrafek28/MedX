import type { ReactNode } from "react";

export type ClinicalSeverity = "critical" | "warning" | "verified" | "neutral";

const severityStyles: Record<ClinicalSeverity, { bar: string; chip: string; label: string }> = {
  critical: { bar: "border-clinical-critical", chip: "bg-clinical-critical/10 text-clinical-critical", label: "HIGH PRIORITY" },
  warning: { bar: "border-clinical-warning", chip: "bg-clinical-warning/10 text-clinical-warning", label: "NEEDS REVIEW" },
  verified: { bar: "border-clinical-verified", chip: "bg-clinical-verified/10 text-clinical-verified", label: "VERIFIED" },
  neutral: { bar: "border-clinical-navy", chip: "bg-clinical-navy/10 text-clinical-navy", label: "INFORMATIONAL" },
};

/**
 * The shared "What happened / Why it matters / What you need to do" pattern
 * every primary clinical screen should answer in seconds. See CLAUDE.md
 * section 11 and section 13's "Judge Comprehension Standard".
 *
 * This reorganizes evidence for legibility; it never removes it. Full detail
 * belongs in a nested `TechnicalProofDisclosure`, not deletion.
 */
export function ClinicalSummaryCard({
  severity,
  severityLabel,
  heading,
  meta,
  whatHappened,
  whyItMatters,
  whatToDo,
  technicalProof,
}: {
  severity: ClinicalSeverity;
  /** Overrides the default label paired with the severity color (accessibility requires a label, never color alone). */
  severityLabel?: string;
  heading: ReactNode;
  meta?: ReactNode;
  whatHappened?: ReactNode;
  whyItMatters?: ReactNode;
  whatToDo?: ReactNode;
  technicalProof?: ReactNode;
}) {
  const style = severityStyles[severity];
  return (
    <section className={`clinical-surface clinical-risk-bar ${style.bar} p-6 sm:p-8`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="type-section-title">{heading}</h3>
          {meta && <div className="mt-1 text-sm text-clinical-muted">{meta}</div>}
        </div>
        <span className={`rounded-[9px] px-2.5 py-1 text-[12px] font-semibold ${style.chip}`}>
          {severityLabel ?? style.label}
        </span>
      </div>

      {whatHappened && <div className="mt-5 max-w-3xl text-[15px] leading-7 text-clinical-ink/90">{whatHappened}</div>}

      {whyItMatters && (
        <div className="mt-5 border-t border-clinical-border/80 pt-5">
          <p className="text-[13px] font-semibold text-clinical-muted">Why MedX flagged this</p>
          <div className="mt-2 max-w-3xl text-[15px] leading-7 text-clinical-ink/90">{whyItMatters}</div>
        </div>
      )}

      {whatToDo && <div className="mt-5">{whatToDo}</div>}

      {technicalProof}
    </section>
  );
}
