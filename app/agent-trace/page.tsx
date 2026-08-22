"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AgentTraceViewer } from "@/components/doctor/AgentTraceViewer";
import { DoctorAppFrame } from "@/components/doctor/DoctorAppFrame";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { useDoctorSession } from "@/components/doctor/DoctorProvider";
import type { AgentEvent, AgentExecutionStatus, AgentRunDetail } from "@/lib/clinical-api";
import { executionTone, groupAgentActivity, timelineDescription } from "@/lib/clinical-ui";

const AGENT_STATUS_OPTIONS: Array<AgentExecutionStatus | ""> = ["", "PENDING", "RUNNING", "COMPLETED", "FAILED", "ABSTAINED"];

const darkTagTone: Record<string, string> = {
  mint: "border-clinicalDark-teal/40 bg-clinicalDark-teal/15 text-clinicalDark-teal",
  blue: "border-clinicalDark-blue/40 bg-clinicalDark-blue/15 text-clinicalDark-ink",
  amber: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  rose: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  neutral: "border-white/15 bg-white/5 text-clinicalDark-ink/70",
  slate: "border-white/15 bg-white/5 text-clinicalDark-ink/70",
};

function DarkTag({ tone, children }: { tone: keyof typeof darkTagTone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex max-w-full items-center break-words rounded-[9px] border px-2.5 py-1 text-[12px] font-medium leading-5 ${darkTagTone[tone]}`}>
      {children}
    </span>
  );
}

const darkInput =
  "w-full rounded-[12px] border border-white/10 bg-[#07121F] px-4 py-2.5 text-sm text-clinicalDark-ink outline-none transition focus:border-clinicalDark-teal";

export default function AgentTracePage() {
  return (
    <DoctorAppFrame>
      <Suspense
        fallback={
          <LoadingState
            title="Opening agent trace"
            message="Preparing the trace workspace and reading the selected run filters."
          />
        }
      >
        <AgentTraceWorkspace />
      </Suspense>
    </DoctorAppFrame>
  );
}

function AgentTraceWorkspace() {
  const session = useDoctorSession();
  const searchParams = useSearchParams();
  const initialRunId = searchParams?.get("runId") ?? "";
  const [runId, setRunId] = useState(initialRunId);
  const [agentName, setAgentName] = useState(searchParams?.get("agent") ?? "");
  const [executionStatus, setExecutionStatus] = useState<AgentExecutionStatus | "">(
    (searchParams?.get("execution_status") as AgentExecutionStatus | null) ?? ""
  );
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [selectedRun, setSelectedRun] = useState<AgentRunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRunId(initialRunId);
  }, [initialRunId]);

  useEffect(() => {
    async function loadTraceWorkspace() {
      if (!session.doctorId) return;
      setLoading(true);
      try {
        const nextEvents = await session.api.listAgentEvents(session.doctorId, {
          run_id: runId || undefined,
          agent_name: agentName || undefined,
          execution_status: executionStatus || undefined,
        });

        let nextRunDetail: AgentRunDetail | null = null;
        const preferredRunId = runId || nextEvents.at(-1)?.run_id;
        if (preferredRunId) {
          nextRunDetail = await session.api.getAgentRun(session.doctorId, preferredRunId);
        }

        setEvents(groupAgentActivity(nextEvents));
        setSelectedRun(nextRunDetail);
        setError(null);
      } catch (traceError) {
        setError(traceError instanceof Error ? traceError.message : "Unable to load agent trace data.");
      } finally {
        setLoading(false);
      }
    }

    void loadTraceWorkspace();
  }, [agentName, executionStatus, runId, session.api, session.doctorId]);

  const knownAgents = useMemo(() => {
    return Array.from(new Set(events.map((event) => event.agent_name))).sort((left, right) => left.localeCompare(right));
  }, [events]);

  if (session.loading && loading) {
    return (
      <LoadingState
        title="Opening agent trace"
        message="Fetching review runs, timeline events, and deterministic explanations from the clinical API."
      />
    );
  }

  if (session.error && !session.doctorId) {
    return (
      <ErrorState
        title="Agent trace unavailable"
        message={session.error}
        actionLabel="Retry bootstrap"
        onRetry={() => void session.refreshDashboard()}
      />
    );
  }

  return (
    <div className="min-w-0 rounded-[24px] border border-white/10 bg-[#07121F] p-5 shadow-[0_30px_90px_rgba(7,18,31,0.22)] sm:p-8">
      <div className="min-w-0 space-y-7">
        <div className="rounded-[20px] border border-white/10 bg-[#0B1826] p-6 sm:p-7">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-[13px] font-semibold text-clinicalDark-teal">
                Agent trace timeline &middot; diagnostic layer
              </p>
              <h1 className="mt-3 max-w-4xl text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-clinicalDark-ink sm:text-[38px]">
                Inspect deterministic review history and event-by-event reasoning
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-clinicalDark-ink/60">
                This page exposes the backend trace directly so the doctor workflow can show run history, agent
                decisions, abstentions, and explanations without reconstructing state from unrelated endpoints.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <DarkTag tone="amber">Simulated federated prototype</DarkTag>
              {selectedRun ? <DarkTag tone="blue">{selectedRun.run_id}</DarkTag> : null}
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <label className="block">
              <span className="mb-2 block text-[12px] font-semibold text-clinicalDark-ink/55">
                Run ID
              </span>
              <input
                value={runId}
                onChange={(event) => setRunId(event.target.value)}
                placeholder="Paste a review run ID"
                className={darkInput}
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-[12px] font-semibold text-clinicalDark-ink/55">
                Agent
              </span>
              <select value={agentName} onChange={(event) => setAgentName(event.target.value)} className={darkInput}>
                <option value="">All agents</option>
                {knownAgents.map((agent) => (
                  <option key={agent} value={agent}>
                    {agent}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-[12px] font-semibold text-clinicalDark-ink/55">
                Execution status
              </span>
              <select
                value={executionStatus}
                onChange={(event) => setExecutionStatus(event.target.value as AgentExecutionStatus | "")}
                className={darkInput}
              >
                {AGENT_STATUS_OPTIONS.map((status) => (
                  <option key={status || "all"} value={status}>
                    {status || "All statuses"}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {error ? (
          <div className="rounded border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">{error}</div>
        ) : null}

        <section className="grid min-w-0 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="min-w-0 break-words rounded-[20px] border border-white/10 bg-[#0B1826] p-6">
            <p className="text-[13px] font-semibold text-clinicalDark-teal">Recent agent events</p>
            <div className="mt-4 space-y-3">
              {loading ? (
                <p className="text-sm text-clinicalDark-ink/55">Loading event history...</p>
              ) : events.length === 0 ? (
                <p className="text-sm text-clinicalDark-ink/55">No agent events matched the selected filters.</p>
              ) : (
                events.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => setRunId(event.run_id)}
                    className="w-full min-w-0 rounded-[16px] border border-white/10 bg-[#07121F] px-4 py-4 text-left transition hover:border-clinicalDark-teal/40"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-clinicalDark-ink">{timelineDescription(event)}</p>
                        <p className="mt-1 break-words font-clinicalMono text-sm text-clinicalDark-ink/55">{event.run_id}</p>
                        <p className="mt-2 text-xs text-clinicalDark-ink/40">{event.completed_at ?? event.created_at}</p>
                      </div>
                      <DarkTag tone={executionTone(event.execution_status)}>{event.execution_status}</DarkTag>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {selectedRun ? (
            <AgentTraceViewer detail={selectedRun} variant="dark" />
          ) : (
            <div className="min-w-0 break-words rounded-[20px] border border-white/10 bg-[#0B1826] p-6">
              <p className="text-[13px] font-semibold text-clinicalDark-ink/55">Run detail</p>
              <h2 className="mt-3 text-xl font-semibold text-clinicalDark-ink">Select a run to inspect the full timeline</h2>
              <p className="mt-3 text-sm leading-6 text-clinicalDark-ink/60">
                Enter a run ID directly or choose an event from the list to load its full trace, including linked
                alerts and deterministic explanations.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
