import type { ApiAuditEvent } from "@/lib/platform-api";

export function labelForAuditEntity(event: Pick<ApiAuditEvent, "entity_type" | "event_type">) {
  if (event.entity_type === "workspace") return "Workspace";
  if (event.entity_type === "healthcare_model") return "Model";
  if (event.entity_type === "artifact") return "Artifact";
  if (event.entity_type === "evidence_review") {
    return event.event_type === "action_plan_generated" ? "Action Plan" : "Review";
  }
  return event.entity_type;
}

export function filterAuditEvents(events: ApiAuditEvent[], filter: string) {
  return events.filter((event) => filter === "All" || labelForAuditEntity(event).toLowerCase() === filter.toLowerCase());
}
