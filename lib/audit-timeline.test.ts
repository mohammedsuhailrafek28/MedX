import assert from "node:assert/strict";
import test from "node:test";
import { filterAuditEvents, labelForAuditEntity } from "@/lib/audit-timeline";
import type { ApiAuditEvent } from "@/lib/platform-api";

test("labelForAuditEntity maps backend entities to product filters", () => {
  assert.equal(labelForAuditEntity(event({ entity_type: "workspace" })), "Workspace");
  assert.equal(labelForAuditEntity(event({ entity_type: "healthcare_model" })), "Model");
  assert.equal(labelForAuditEntity(event({ entity_type: "artifact" })), "Artifact");
  assert.equal(labelForAuditEntity(event({ entity_type: "evidence_review" })), "Review");
  assert.equal(labelForAuditEntity(event({ event_type: "action_plan_generated", entity_type: "evidence_review" })), "Action Plan");
});

test("filterAuditEvents filters the timeline without mutating events", () => {
  const events = [
    event({ id: 1, entity_type: "workspace" }),
    event({ id: 2, entity_type: "healthcare_model" }),
    event({ id: 3, entity_type: "artifact" }),
  ];

  assert.equal(filterAuditEvents(events, "All").length, 3);
  assert.deepEqual(filterAuditEvents(events, "Model").map((item) => item.id), [2]);
  assert.deepEqual(filterAuditEvents(events, "Artifact").map((item) => item.id), [3]);
});

function event(overrides: Partial<ApiAuditEvent> = {}): ApiAuditEvent {
  return {
    id: 1,
    event_type: "workspace_created",
    entity_type: "workspace",
    entity_id: 1,
    title: "Workspace created",
    description: "Demo event",
    created_at: "2026-06-14T00:00:00Z",
    ...overrides,
  };
}
