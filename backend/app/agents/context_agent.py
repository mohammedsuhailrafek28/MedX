from __future__ import annotations

from backend.app.agents.base import AgentFinding
from backend.app.agents.base import AgentStepResult
from backend.app.agents.base import DeterministicAgent
from backend.app.agents.base import PrescriptionSnapshot
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity


class ContextAgent(DeterministicAgent):
    agent_name = "context_agent"

    def run(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=self.agent_name,
            input_event_id="initial_safety.output",
            output_event_id="context.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        findings: list[AgentFinding] = []

        if not snapshot.allergies:
            findings.append(
                AgentFinding(
                    alert_type="missing_allergy_information",
                    severity=AlertSeverity.MEDIUM,
                    title="Allergy information is missing",
                    technical_reason="Prototype context check found no allergy entries for this patient.",
                    clinician_message="Allergy information is missing, so the prototype should request clarification.",
                    recommendation="REQUEST_INFORMATION",
                    blocking=True,
                    missing_evidence=["allergy information"],
                    confidence=0.74,
                )
            )

        for item in snapshot.items:
            missing_fields: list[str] = []
            for key in ["dose", "frequency", "duration", "route"]:
                value = str(item.get(key, "")).strip()
                if not value:
                    missing_fields.append(key)
            if missing_fields:
                findings.append(
                    AgentFinding(
                        alert_type="missing_prescription_details",
                        severity=AlertSeverity.HIGH,
                        title="Prescription details are incomplete",
                        technical_reason=f"Missing required prototype fields: {', '.join(missing_fields)}.",
                        clinician_message="The prescription is incomplete, so the prototype cannot complete a reliable review.",
                        recommendation="REQUEST_INFORMATION",
                        blocking=True,
                        missing_evidence=missing_fields,
                        confidence=0.82,
                        prescription_item_id=int(item["id"]),
                    )
                )

        has_ckd = any("kidney" in diagnosis.lower() for diagnosis in snapshot.diagnoses)
        contains_nsaid = any(str(item.get("medication", "")).lower() == "ibuprofen" for item in snapshot.items)
        if has_ckd and contains_nsaid:
            renal_labs = [lab for lab in snapshot.relevant_labs if str(lab.get("name", "")).lower() == "egfr"]
            if not renal_labs or not any(bool(lab.get("recent")) for lab in renal_labs):
                findings.append(
                    AgentFinding(
                        alert_type="missing_recent_renal_confirmation",
                        severity=AlertSeverity.MEDIUM,
                        title="Recent renal confirmation is missing",
                        technical_reason=(
                            "Prototype context rules require a recent renal confirmation flag before closing an NSAID review "
                            "for a patient with chronic kidney disease."
                        ),
                        clinician_message=(
                            "Recent renal evidence was not marked as available, so the prototype requests more information "
                            "instead of pretending certainty."
                        ),
                        recommendation="REQUEST_INFORMATION",
                        blocking=True,
                        missing_evidence=["recent renal confirmation"],
                        confidence=0.67,
                    )
                )

        missing_evidence = [entry for finding in findings for entry in finding.missing_evidence]
        decision = "REQUEST_INFORMATION" if findings else "PROCEED"
        status = AgentExecutionStatus.ABSTAINED if findings else AgentExecutionStatus.COMPLETED
        return step.finish(
            status=status,
            confidence=0.8 if findings else 0.96,
            evidence={"patient_fields_checked": ["allergies", "relevant_labs", "diagnoses", "active_medications"]},
            recommendation={"next_step": decision},
            observation="Prototype context review completed against stored patient fields and prescription completeness.",
            decision=decision,
            action="Return missing-evidence findings when the stored prototype context is incomplete.",
            explanation="Deterministic prototype context checks only. No live EHR retrieval or clinical inference was performed.",
            findings=findings,
            metadata={
                "prototype_label": "Simulated prototype context review. Not for clinical use.",
                "missing_evidence": missing_evidence,
                "abstained": bool(findings),
            },
        )
