"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ActivityPanel } from "@/components/clinical/ActivityPanel";
import { ClinicalSummaryCard } from "@/components/clinical/ClinicalSummaryCard";
import { Tag } from "@/components/clinical/Tag";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { useDoctorSession } from "@/components/doctor/DoctorProvider";
import type { AgentEvent, DashboardPrescription } from "@/lib/clinical-api";
import {
  alertSeverityToClinical,
  clinicalTagTone,
  executionTone,
  groupAgentActivity,
  prescriptionWorkflowLabel,
  statusTone,
} from "@/lib/clinical-ui";
import { fadeUpVariants, motionTransition, staggerContainer, useReducedMotionSafe } from "@/lib/motion";

function isHighRiskPatient(patientName: string, prescriptionByPatientName: Map<string, DashboardPrescription>) {
  const prescription = prescriptionByPatientName.get(patientName) ?? null;
  if (!prescription) return false;
  return prescription.blocking_alert_count > 0 || prescription.status === "PHARMACY_HELD";
}

export default function DoctorOverviewPage() {
  const session = useDoctorSession();
  const reduced = useReducedMotionSafe();
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [highRiskOnly, setHighRiskOnly] = useState(false);

  useEffect(() => {
    async function loadEvents() {
      if (!session.doctorId) return;
      try {
        const nextEvents = await session.api.listAgentEvents(session.doctorId, {});
        setEvents(groupAgentActivity(nextEvents));
        setEventsError(null);
      } catch (error) {
        setEventsError(error instanceof Error ? error.message : "Unable to load recent agent activity.");
      }
    }

    void loadEvents();
  }, [session.api, session.doctorId]);

  const prescriptionByPatientName = useMemo(() => {
    const map = new Map<string, DashboardPrescription>();
    session.dashboard?.recent_prescriptions.forEach((prescription) => {
      if (!map.has(prescription.patient_name)) map.set(prescription.patient_name, prescription);
    });
    return map;
  }, [session.dashboard]);

  if (session.loading && !session.dashboard) {
    return <LoadingState title="Opening doctor workspace" message="Resolving the prototype doctor and loading dashboard data." />;
  }

  if (session.error && !session.dashboard) {
    return <ErrorState title="Doctor workspace unavailable" message={session.error} actionLabel="Retry bootstrap" onRetry={() => void session.refreshDashboard()} />;
  }

  if (!session.dashboard) {
    return <ErrorState title="Dashboard unavailable" message="The doctor dashboard could not be loaded from the clinical API." />;
  }

  const dashboard = session.dashboard;
  const visiblePatientQueue = highRiskOnly
    ? dashboard.patient_queue.filter((patient) => isHighRiskPatient(patient.name, prescriptionByPatientName))
    : dashboard.patient_queue;

  const severityRank: Record<string, number> = { CRITICAL: 0, HIGH: 1 };
  const rankedHighRiskAlerts = [...dashboard.high_risk_alerts].sort(
    (a, b) => (severityRank[a.severity] ?? 2) - (severityRank[b.severity] ?? 2)
  );
  const [topAlert, ...otherHighRiskAlerts] = rankedHighRiskAlerts;

  return (
    <div className="px-5 py-5 sm:px-8 sm:py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-clinical-teal">Clinical Dashboard</p>
          <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-[-0.02em] text-clinical-ink">
            Welcome back, {dashboard.doctor.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tag tone="muted">{dashboard.doctor.hospital.name}</Tag>
          <Tag tone="blue">{dashboard.federation_model_version_placeholder}</Tag>
          <Tag tone="warning">Requires clinician review</Tag>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          <div>
            <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.12em] text-clinical-teal">
              Requires attention
            </p>
            <div className="mt-2">
              {topAlert ? (
                <Link href={`/doctor/prescriptions/${topAlert.prescription_id}`} className="block">
                  <ClinicalSummaryCard
                    severity={alertSeverityToClinical(topAlert.severity)}
                    severityLabel={topAlert.severity}
                    heading={topAlert.title}
                    meta={`Prescription #${topAlert.prescription_id} · ${topAlert.status}`}
                    whatToDo={
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-clinical-blue">
                        Review this case
                        <span aria-hidden="true">&rarr;</span>
                      </span>
                    }
                  />
                </Link>
              ) : (
                <div className="clinical-surface p-5">
                  <p className="text-sm leading-6 text-clinical-ink/90">
                    No high-risk alerts currently require review in this prototype hospital.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <StatTile label="Connection" value={session.connectionLabel} />
            <StatTile label="Patient queue" value={String(dashboard.patient_queue.length)} />
            <StatTile
              label="Open high-risk alerts"
              value={String(dashboard.high_risk_alerts.length)}
              active={highRiskOnly}
              onToggle={dashboard.high_risk_alerts.length > 0 ? () => setHighRiskOnly((current) => !current) : undefined}
            />
            <StatTile label="Near-miss feed" value={dashboard.near_miss_placeholder_metric} />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold text-clinical-ink">Patient queue</h2>
                {highRiskOnly ? (
                  <button
                    type="button"
                    onClick={() => setHighRiskOnly(false)}
                    className="rounded-full border border-clinical-critical/30 bg-clinical-critical/10 px-3 py-1 text-xs font-semibold text-clinical-critical transition hover:bg-clinical-critical/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue"
                  >
                    High-risk only &middot; Clear filter
                  </button>
                ) : null}
              </div>
              <Link href="/doctor/patients" className="text-sm font-semibold text-clinical-blue hover:underline">
                Open all patients
              </Link>
            </div>

            <div className="mt-3 overflow-hidden rounded-[14px] border border-clinical-border bg-clinical-surface shadow-clinicalCard">
              <div className="hidden grid-cols-12 gap-2 border-b border-clinical-border px-4 py-2.5 sm:grid">
                <div className="col-span-3 font-clinicalMono text-[10px] uppercase tracking-[0.12em] text-clinical-muted">Patient</div>
                <div className="col-span-2 text-center font-clinicalMono text-[10px] uppercase tracking-[0.12em] text-clinical-muted">Status</div>
                <div className="col-span-4 font-clinicalMono text-[10px] uppercase tracking-[0.12em] text-clinical-muted">Clinical context</div>
                <div className="col-span-2 font-clinicalMono text-[10px] uppercase tracking-[0.12em] text-clinical-muted">Insight</div>
                <div className="col-span-1 text-right font-clinicalMono text-[10px] uppercase tracking-[0.12em] text-clinical-muted">Updated</div>
              </div>

              <motion.div initial="hidden" animate="visible" variants={staggerContainer(reduced, 0.04)}>
                {visiblePatientQueue.length === 0 ? (
                  <div className="px-4 py-5 text-sm text-clinical-muted">
                    {highRiskOnly ? (
                      <>
                        No queued patients currently have a blocking alert or pharmacy hold.{" "}
                        <button type="button" onClick={() => setHighRiskOnly(false)} className="font-semibold text-clinical-blue hover:underline">
                          Show all patients
                        </button>
                      </>
                    ) : (
                      "No patients are queued in this prototype session yet."
                    )}
                  </div>
                ) : (
                  visiblePatientQueue.map((patient) => {
                    const prescription = prescriptionByPatientName.get(patient.name) ?? null;
                    const statusTag = prescription
                      ? { tone: clinicalTagTone(statusTone(prescription.status)), label: prescriptionWorkflowLabel(prescription.status) }
                      : { tone: "muted" as const, label: "No prescription this session" };

                    let insight = "No prescription in this session";
                    let insightTone: "critical" | "muted" = "muted";
                    if (prescription && prescription.blocking_alert_count > 0) {
                      insight = `${prescription.blocking_alert_count} blocking alert${prescription.blocking_alert_count > 1 ? "s" : ""}`;
                      insightTone = "critical";
                    } else if (prescription?.status === "PHARMACY_HELD") {
                      insight = "Pharmacist hold";
                      insightTone = "critical";
                    } else if (prescription) {
                      insight = "No blocking alerts";
                    }

                    return (
                      <motion.div key={patient.id} variants={fadeUpVariants(false)} transition={motionTransition(reduced, "fast")}>
                        <Link
                          href={`/doctor/patients/${patient.id}`}
                          className="grid grid-cols-2 gap-3 border-b border-clinical-border px-4 py-3.5 transition duration-200 last:border-b-0 hover:bg-clinical-frost sm:grid-cols-12 sm:items-center sm:gap-2"
                        >
                          <div className="col-span-2 sm:col-span-3">
                            <p className="text-sm font-semibold text-clinical-ink">{patient.name}</p>
                            <p className="mt-0.5 text-xs text-clinical-muted">
                              MRN {patient.medical_record_number} &middot; {patient.age}y {patient.sex}
                            </p>
                          </div>
                          <div className="flex sm:col-span-2 sm:justify-center">
                            <Tag tone={statusTag.tone}>{statusTag.label}</Tag>
                          </div>
                          <div className="col-span-2 sm:col-span-4">
                            <p className="truncate text-sm text-clinical-ink/85">
                              {patient.diagnoses.length > 0 ? patient.diagnoses.join(", ") : "No recorded diagnoses"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 sm:col-span-2">
                            <span
                              aria-hidden="true"
                              className={`size-1.5 rounded-full ${insightTone === "critical" ? "bg-clinical-critical" : "bg-clinical-border"}`}
                            />
                            <span className={`text-xs font-medium ${insightTone === "critical" ? "text-clinical-critical" : "text-clinical-muted"}`}>
                              {insight}
                            </span>
                          </div>
                          <div className="text-left text-xs text-clinical-muted sm:col-span-1 sm:text-right">
                            {prescription ? new Date(prescription.created_at).toLocaleDateString() : "—"}
                          </div>
                        </Link>
                      </motion.div>
                    );
                  })
                )}
              </motion.div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="clinical-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-clinical-ink">Continue active work</h2>
            </div>
            <div className="mt-3">
              <ActivityPanel
                items={dashboard.recent_prescriptions.map((prescription) => ({
                  id: prescription.id,
                  title: prescription.patient_name,
                  subtitle: `Prescription #${prescription.id}`,
                  statusTag: { tone: clinicalTagTone(statusTone(prescription.status)), label: prescriptionWorkflowLabel(prescription.status) },
                  href: `/doctor/prescriptions/${prescription.id}`,
                }))}
                maxVisible={5}
                emptyLabel="No prescriptions have been created in this prototype session yet."
              />
            </div>
          </div>

          <div className="clinical-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-clinical-ink">Recent agent activity</h2>
              <Link href="/agent-trace" className="text-xs font-semibold text-clinical-blue hover:underline">
                Open Agent Trace
              </Link>
            </div>
            {eventsError ? <p className="mt-2 text-xs text-clinical-critical">{eventsError}</p> : null}
            <div className="mt-3">
              <ActivityPanel
                items={events.map((event) => ({
                  id: event.id,
                  title: event.agent_name,
                  subtitle: event.event_type.replaceAll("_", " "),
                  statusTag: { tone: clinicalTagTone(executionTone(event.execution_status)), label: event.execution_status },
                  href: event.run_id ? `/agent-trace?runId=${encodeURIComponent(event.run_id)}` : "/agent-trace",
                }))}
                maxVisible={4}
                emptyLabel="Agent activity will appear here after the first prototype review run."
              />
            </div>
          </div>

          {otherHighRiskAlerts.length > 0 ? (
            <div className="clinical-surface p-4">
              <h2 className="text-sm font-semibold text-clinical-ink">Other high-risk alerts</h2>
              <div className="mt-3">
                <ActivityPanel
                  items={otherHighRiskAlerts.map((alert) => ({
                    id: alert.id,
                    title: alert.title,
                    subtitle: `Prescription #${alert.prescription_id} · ${alert.status}`,
                    statusTag: { tone: "critical", label: alert.severity },
                    href: `/doctor/prescriptions/${alert.prescription_id}`,
                  }))}
                  maxVisible={4}
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  active,
  onToggle,
}: {
  label: string;
  value: string;
  active?: boolean;
  onToggle?: () => void;
}) {
  const content = (
    <>
      <p className="text-xs font-semibold text-clinical-muted">{label}</p>
      <p className="mt-1.5 text-sm font-semibold text-clinical-ink">{value}</p>
    </>
  );

  if (!onToggle) {
    return <div className="rounded-[14px] border border-clinical-border bg-clinical-frost px-4 py-3">{content}</div>;
  }

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={`rounded-[14px] border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue ${
        active
          ? "border-clinical-critical/40 bg-clinical-critical/10"
          : "border-clinical-border bg-clinical-frost hover:border-clinical-blue/40 hover:bg-clinical-surface"
      }`}
    >
      {content}
    </button>
  );
}
