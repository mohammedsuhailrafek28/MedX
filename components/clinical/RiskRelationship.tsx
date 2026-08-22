import type { ReactNode } from "react";

function RelationshipNode({ label, items, tone }: { label: string; items: string[]; tone: "neutral" | "warning" }) {
  return (
    <div
      className={`min-w-0 flex-1 rounded-[14px] border p-4 ${
        tone === "warning" ? "border-clinical-warning/30 bg-clinical-warning/5" : "border-clinical-border bg-clinical-canvas"
      }`}
    >
      <p className="font-clinicalMono text-[10px] font-semibold uppercase tracking-[0.12em] text-clinical-muted">{label}</p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-clinical-muted">None recorded</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((item) => (
            <li key={item} className="text-sm font-medium leading-5 text-clinical-ink">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RelationshipConnector({ children }: { children?: ReactNode }) {
  return (
    <div aria-hidden="true" className="flex shrink-0 items-center justify-center px-1 text-clinical-muted sm:flex-col sm:py-2">
      <span className="rotate-90 text-lg leading-none sm:rotate-0">&rarr;</span>
      {children ? <span className="mt-1 hidden text-[10px] font-semibold uppercase tracking-[0.08em] sm:block">{children}</span> : null}
    </div>
  );
}

/**
 * Answers "what was prescribed, against what's already active, and why does
 * that matter for this patient?" as a compact relationship instead of a long
 * explanatory paragraph — see CLAUDE.md "Report-to-Application" direction.
 * All three columns are real backend-derived strings supplied by the caller
 * (active medications, proposed order items, patient risk modifiers); this
 * component only arranges them, it never invents clinical content.
 */
export function RiskRelationship({
  activeTherapy,
  proposedOrder,
  modifiers,
}: {
  activeTherapy: string[];
  proposedOrder: string[];
  modifiers: string[];
}) {
  return (
    <div className="flex flex-col gap-0 sm:flex-row sm:items-stretch sm:gap-0">
      <RelationshipNode label="Active therapy" items={activeTherapy} tone="neutral" />
      <RelationshipConnector>meets</RelationshipConnector>
      <RelationshipNode label="Proposed order" items={proposedOrder} tone="neutral" />
      <RelationshipConnector>with</RelationshipConnector>
      <RelationshipNode label="Patient modifier" items={modifiers} tone="warning" />
    </div>
  );
}
