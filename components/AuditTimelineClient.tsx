"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/Badge";
import { LiveDataBadge } from "@/components/LiveDataBadge";
import { filterAuditEvents, labelForAuditEntity } from "@/lib/audit-timeline";
import { fetchPlatformData, type ApiAuditEvent, type DataStatus } from "@/lib/platform-api";

const filters = ["All", "Workspace", "Model", "Artifact", "Review", "Action Plan"];

export function AuditTimelineClient() {
  const [events, setEvents] = useState<ApiAuditEvent[]>([]);
  const [status, setStatus] = useState<DataStatus>("Local fallback");
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    let mounted = true;

    async function load() {
      const result = await fetchPlatformData<ApiAuditEvent[]>("/api/audit-events", []);
      if (!mounted) return;
      setEvents(result.data);
      setStatus(result.status);
    }

    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const visibleEvents = useMemo(
    () => filterAuditEvents(events, filter),
    [events, filter]
  );

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="mint">Audit Timeline</Badge>
        <LiveDataBadge status={status} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            type="button"
            key={item}
            onClick={() => setFilter(item)}
            className={`rounded-full border px-4 py-2 text-sm font-black transition ${
              filter === item
                ? "border-med-mint bg-med-mint text-night"
                : "border-white/10 bg-white/[0.04] text-white/65 hover:border-white/25"
            }`}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-4">
        {visibleEvents.length > 0 ? (
          visibleEvents.map((event) => (
            <article key={event.id} className="rounded-lg border border-white/10 bg-white/[0.035] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="blue">{event.event_type.replaceAll("_", " ")}</Badge>
                  <Badge tone="neutral">{labelForAuditEntity(event)}</Badge>
                </div>
                <time className="text-xs font-bold text-white/45">{new Date(event.created_at).toLocaleString()}</time>
              </div>
              <h2 className="mt-4 text-2xl font-black text-white">{event.title}</h2>
              <p className="mt-2 text-sm leading-6 text-white/65">{event.description}</p>
              <p className="mt-4 text-xs font-bold uppercase tracking-normal text-white/35">
                Entity {event.entity_type} #{event.entity_id}
              </p>
            </article>
          ))
        ) : (
          <div className="rounded-lg border border-white/10 bg-white/[0.035] p-8 text-center">
            <Badge tone="amber">No audit events</Badge>
            <p className="mt-4 text-sm leading-6 text-white/62">
              Start the backend, seed demo data, or run an evidence review to populate persisted audit history.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
