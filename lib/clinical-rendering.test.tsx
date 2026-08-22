import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AlertCard } from "@/components/doctor/AlertCard";
import { AgentTraceViewer } from "@/components/doctor/AgentTraceViewer";
import type { AgentRunDetail, ClinicalAlert } from "@/lib/clinical-api";

const alertFixture: ClinicalAlert = {
  id: 201,
  prescription_id: 44,
  prescription_item_id: 3,
  alert_type: "MISSING_EVIDENCE",
  severity: "HIGH",
  title: "Renal evidence missing before NSAID review",
  technical_reason: "Recent renal value and dose confirmation are required.",
  clinician_explanation: "The prototype abstains until the clinician provides current renal context.",
  recommendation: "REQUEST_INFORMATION",
  confidence: 0.88,
  decision: null,
  review_run_id: "run-77",
  is_blocking: true,
  evidence_source: [
    {
      evidence_type: "simulated_federated_prototype",
      limitations: ["Prototype source only", "Requires clinician review"],
    },
  ],
  status: "OPEN",
  created_at: "2026-08-06T09:15:00Z",
};

const traceFixture: AgentRunDetail = {
  run_id: "run-77",
  correlation_id: "corr-77",
  prescription_id: 44,
  prototype_label: "Simulated prototype",
  alerts: [alertFixture],
  events: [
    {
      id: 1,
      run_id: "run-77",
      correlation_id: "corr-77",
      parent_event_id: null,
      prescription_id: 44,
      hospital_id: 2,
      agent_name: "Safety Agent",
      event_type: "DECISION_RECORDED",
      execution_status: "ABSTAINED",
      review_signature: "sig-77",
      input_summary: { medication: "ibuprofen" },
      observation: "CKD and warfarin increase NSAID risk.",
      decision: "Request more evidence before proceeding.",
      action: "Create blocking alert.",
      explanation: "Simulated federated evidence suggests elevated harm risk.",
      confidence: 0.91,
      evidence_references: [{ label: "simulated_federated_prototype" }],
      started_at: "2026-08-06T09:16:00Z",
      completed_at: "2026-08-06T09:16:03Z",
      created_at: "2026-08-06T09:16:03Z",
    },
  ],
};

test("AlertCard renders clinician actions and evidence labels for blocking alerts", () => {
  const html = renderToStaticMarkup(
    <AlertCard
      alert={alertFixture}
      onAcknowledge={() => undefined}
      onOverride={() => undefined}
      onRevise={() => undefined}
      onProvideEvidence={() => undefined}
    />
  );

  assert.match(html, /Renal evidence missing before NSAID review/);
  assert.match(html, /Blocks finalisation/);
  assert.match(html, /Provide missing evidence/);
  assert.match(html, /simulated_federated_prototype/);
  assert.match(html, /Requires clinician review/);
});

test("AgentTraceViewer renders the trace explanation, run id, and agent event details", () => {
  const html = renderToStaticMarkup(<AgentTraceViewer detail={traceFixture} />);

  assert.match(html, /run-77/);
  assert.match(html, /corr-77/);
  assert.match(html, /Safety Agent/);
  assert.match(html, /Request more evidence before proceeding/);
  assert.match(html, /Structured event details/);
});
