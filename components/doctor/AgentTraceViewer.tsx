"use client";

import { ActorIcon } from "@/components/clinical/ActorIcon";
import { Tag } from "@/components/clinical/Tag";
import type { AgentRunDetail } from "@/lib/clinical-api";
import { clinicalTagTone, deriveActorKind, executionTone } from "@/lib/clinical-ui";

type Variant = "light" | "dark";

type ThemeTokens = {
  surface: string;
  heading: string;
  eyebrow: string;
  body: string;
  event: string;
  connector: string;
  index: string;
  field: string;
  fieldLabel: string;
  fieldValue: string;
  details: string;
  summary: string;
};

const theme: Record<Variant, ThemeTokens> = {
  light: {
    surface: "clinical-surface min-w-0 break-words p-6",
    heading: "text-clinical-ink",
    eyebrow: "text-clinical-teal",
    body: "text-clinical-muted",
    event: "border-clinical-border bg-clinical-canvas",
    connector: "bg-clinical-border",
    index: "bg-clinical-navy text-white",
    field: "border-clinical-border bg-clinical-surface",
    fieldLabel: "text-clinical-muted",
    fieldValue: "text-clinical-ink/85",
    details: "border-clinical-border bg-clinical-surface",
    summary: "text-clinical-ink",
  },
  dark: {
    surface: "min-w-0 break-words rounded-[20px] border border-white/10 bg-[#0B1826] p-6",
    heading: "text-clinicalDark-ink",
    eyebrow: "text-clinicalDark-teal",
    body: "text-clinicalDark-ink/60",
    event: "border-white/10 bg-[#07121F]",
    connector: "bg-white/15",
    index: "bg-clinicalDark-teal/20 text-clinicalDark-teal border border-clinicalDark-teal/40",
    field: "border-white/10 bg-[#0B1826]",
    fieldLabel: "text-clinicalDark-ink/45",
    fieldValue: "text-clinicalDark-ink/80",
    details: "border-white/10 bg-[#07121F]",
    summary: "text-clinicalDark-ink/90",
  },
};

export function AgentTraceViewer({
  detail,
  compact = false,
  variant = "light",
}: {
  detail: AgentRunDetail;
  compact?: boolean;
  variant?: Variant;
}) {
  const t = theme[variant];

  return (
    <div className={t.surface}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className={`text-[13px] font-semibold ${t.eyebrow}`}>Agent trace</p>
          <h2 className={`tabular-data mt-2 font-clinicalMono text-xl font-semibold ${t.heading}`}>{detail.run_id}</h2>
          <p className={`mt-2 max-w-2xl text-sm leading-6 ${t.body}`}>
            MedX agents inspect context, detect risk, consult simulated federated evidence, explain their decision and
            record every action for clinician review.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tag tone="muted">{detail.correlation_id}</Tag>
          <Tag tone="warning">Simulated prototype</Tag>
        </div>
      </div>

      <div className={`mt-6 ${compact ? "space-y-3" : "space-y-4"}`}>
        {detail.events.map((event, index) => (
          <div key={event.id} className={`relative rounded-[16px] border p-4 ${t.event}`}>
            {!compact && index < detail.events.length - 1 ? (
              <div className={`absolute left-7 top-[4.5rem] h-8 w-px ${t.connector}`} />
            ) : null}
            <div className="flex items-start gap-4">
              <div className={`grid h-9 w-9 shrink-0 place-items-center rounded font-clinicalMono text-sm font-bold ${t.index}`}>
                {index + 1}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ActorIcon kind={deriveActorKind(event.event_type)} className={t.heading} />
                  <p className={`font-semibold ${t.heading}`}>{event.agent_name}</p>
                  <Tag tone={clinicalTagTone(executionTone(event.execution_status))}>{event.execution_status}</Tag>
                  <Tag tone="muted">{event.event_type}</Tag>
                </div>
                <div className="mt-3 grid gap-3 text-sm lg:grid-cols-2">
                  <TraceField label="Observation" value={event.observation} theme={t} />
                  <TraceField label="Decision" value={event.decision} theme={t} />
                  <TraceField label="Action" value={event.action} theme={t} />
                  <TraceField label="Explanation" value={event.explanation} theme={t} />
                </div>
                <details className={`group mt-4 rounded border p-4 ${t.details}`}>
                  <summary className={`cursor-pointer text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden ${t.summary}`}>
                    Structured event details
                    <span aria-hidden="true" className="ml-1.5 inline-block transition-transform group-open:rotate-180">
                      &#8250;
                    </span>
                  </summary>
                  <div className="mt-3 grid gap-3 text-sm lg:grid-cols-2">
                    <TraceField label="Input summary" value={JSON.stringify(event.input_summary, null, 2)} preformatted theme={t} />
                    <TraceField label="Evidence references" value={JSON.stringify(event.evidence_references, null, 2)} preformatted theme={t} />
                    <TraceField label="Started" value={event.started_at ?? "Unavailable"} theme={t} />
                    <TraceField label="Completed" value={event.completed_at ?? "Unavailable"} theme={t} />
                    <TraceField label="Confidence" value={event.confidence !== null ? String(event.confidence) : "Unavailable"} theme={t} />
                    <TraceField label="Parent event" value={event.parent_event_id ? String(event.parent_event_id) : "None"} theme={t} />
                  </div>
                </details>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TraceField({
  label,
  value,
  preformatted = false,
  theme: t,
}: {
  label: string;
  value: string;
  preformatted?: boolean;
  theme: ThemeTokens;
}) {
  return (
    <div className={`min-w-0 rounded-[14px] border p-3 ${t.field}`}>
      <p className={`text-[12px] font-semibold ${t.fieldLabel}`}>{label}</p>
      {preformatted ? (
        <pre className={`mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-words font-clinicalMono text-xs leading-5 ${t.fieldValue}`}>{value}</pre>
      ) : (
        <p className={`mt-2 break-words leading-6 ${t.fieldValue}`}>{value}</p>
      )}
    </div>
  );
}
