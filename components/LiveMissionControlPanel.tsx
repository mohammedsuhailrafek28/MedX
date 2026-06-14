"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { LiveDataBadge } from "@/components/LiveDataBadge";
import {
  buildFallbackLiveSummary,
  fetchPlatformData,
  type ApiAuditEvent,
  type DataStatus,
  type MissionControlLiveSummary,
} from "@/lib/platform-api";

export function LiveMissionControlPanel() {
  const [summary, setSummary] = useState<MissionControlLiveSummary>(buildFallbackLiveSummary());
  const [auditEvents, setAuditEvents] = useState<ApiAuditEvent[]>([]);
  const [status, setStatus] = useState<DataStatus>("Local fallback");

  useEffect(() => {
    let mounted = true;

    async function load() {
      const summaryResult = await fetchPlatformData<MissionControlLiveSummary>(
        "/api/mission-control/live-summary",
        buildFallbackLiveSummary()
      );
      const auditResult = await fetchPlatformData<ApiAuditEvent[]>("/api/audit-events", []);

      if (!mounted) return;
      setSummary(summaryResult.data);
      setAuditEvents(auditResult.data);
      setStatus(summaryResult.status === "Live backend" || auditResult.status === "Live backend" ? "Live backend" : "Local fallback");
    }

    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const metrics = [
    ["Workspaces", String(summary.workspaces)],
    ["Models", String(summary.models)],
    ["Artifacts", String(summary.artifacts)],
    ["Evidence reviews", String(summary.evidence_reviews)],
    ["Action plans", String(summary.action_plans)],
    ["Audit events", String(summary.audit_events)],
  ];

  return (
    <section className="mt-14 rounded-lg border border-med-mint/25 bg-med-mint/10 p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="mint">Live platform layer</Badge>
            <LiveDataBadge status={status} />
          </div>
          <h2 className="mt-4 text-3xl font-black text-white">Mission Control now reads operational summaries.</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
            When FastAPI and PostgreSQL are running, these counts come from persisted workspaces, models, artifacts,
            evidence reviews, action plans, and audit events. If unavailable, MedX keeps the demo stable with local data.
          </p>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-night/40">
        <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-6">
          {metrics.map(([label, value]) => (
            <div key={label} className="p-4">
              <p className="text-sm text-white/55">{label}</p>
              <p className="mt-2 text-2xl font-black text-white">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-3">
        {(auditEvents.length > 0
          ? auditEvents.slice(0, 5).map((event) => event.title)
          : summary.latest_audit.length > 0
            ? summary.latest_audit
            : ["No backend audit events available yet"]
        ).map((event, index) => (
          <div key={`${event}-${index}`} className="flex items-center gap-4 rounded-lg border border-white/10 bg-white/[0.04] p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-med-mint text-xs font-black text-night">
              {index + 1}
            </span>
            <p className="text-sm font-black text-white">{event}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
