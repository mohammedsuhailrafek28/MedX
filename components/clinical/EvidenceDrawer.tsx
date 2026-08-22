"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Drawer } from "@/components/clinical/Drawer";

export type EvidenceDrawerTab = {
  id: string;
  label: string;
  content: ReactNode;
};

/**
 * Right-side technical-evidence drawer: the progressive-disclosure boundary
 * between the human-meaning-first workspace and complete backend evidence
 * (findings, lineage, audit metadata, raw payloads). Replaces raw JSON/long
 * technical detail embedded directly in application pages — see CLAUDE.md
 * section 12. Nothing here is summarized away or fabricated; every tab is
 * real backend data the caller supplies, only relocated behind "View
 * technical proof" instead of always rendered inline.
 */
export function EvidenceDrawer({
  open,
  onClose,
  title,
  subtitle,
  tabs,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  tabs: EvidenceDrawerTab[];
}) {
  const [activeTab, setActiveTab] = useState(tabs[0]?.id ?? "");

  useEffect(() => {
    if (open) setActiveTab(tabs[0]?.id ?? "");
    // Reset to the first tab each time the drawer opens for a (possibly
    // different) record; intentionally not reacting to `tabs` identity
    // changes while open, to avoid resetting mid-inspection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const active = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];

  return (
    <Drawer open={open} onClose={onClose} label={title}>
      <div className="flex items-start justify-between gap-4 border-b border-clinical-border px-6 py-5">
        <div className="min-w-0">
          <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.14em] text-clinical-teal">
            Technical proof
          </p>
          <h2 className="mt-1.5 truncate text-lg font-semibold text-clinical-ink">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm text-clinical-muted">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close evidence drawer"
          className="shrink-0 rounded border border-clinical-border px-2.5 py-1.5 text-sm font-semibold text-clinical-muted transition hover:border-clinical-blue hover:text-clinical-blue"
        >
          Close
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-clinical-border px-6 py-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-current={tab.id === active?.id}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              tab.id === active?.id
                ? "border-clinical-blue bg-clinical-blue/10 text-clinical-blue"
                : "border-clinical-border bg-clinical-frost text-clinical-muted hover:border-clinical-blue/40 hover:text-clinical-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{active?.content}</div>
    </Drawer>
  );
}

/** Standard "raw payload" tab body: formatted JSON in the existing proof-well treatment. */
export function RawPayloadView({ data }: { data: unknown }) {
  return (
    <pre className="clinical-proof-well max-h-full overflow-auto whitespace-pre-wrap break-words p-4 text-xs leading-5">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
