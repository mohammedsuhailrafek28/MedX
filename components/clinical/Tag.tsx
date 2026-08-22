import type { ReactNode } from "react";
import type { ClinicalTagTone } from "@/lib/clinical-ui";

const tagStyles: Record<ClinicalTagTone, string> = {
  critical: "border-clinical-critical/30 bg-clinical-critical/10 text-clinical-critical",
  warning: "border-clinical-warning/30 bg-clinical-warning/10 text-clinical-warning",
  verified: "border-clinical-verified/30 bg-clinical-verified/10 text-clinical-verified",
  blue: "border-clinical-blue/30 bg-clinical-blue/10 text-clinical-blue",
  muted: "border-clinical-border bg-clinical-frost text-clinical-muted",
};

/**
 * Shared MedX Clinical Intelligence status/metadata chip. Color always pairs
 * with the label text itself (never color alone) per CLAUDE.md accessibility
 * and clinical-state requirements.
 */
export function Tag({ tone, children }: { tone: ClinicalTagTone; children: ReactNode }) {
  return (
    <span className={`inline-flex max-w-full items-center break-words rounded-[9px] border px-2.5 py-1 text-[12px] font-medium leading-5 ${tagStyles[tone]}`}>
      {children}
    </span>
  );
}
