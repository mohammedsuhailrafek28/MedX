from __future__ import annotations

from typing import Literal

from backend.app.agents.base import AgentFinding
from backend.app.agents.base import AgentStepResult
from backend.app.agents.base import DeterministicAgent
from backend.app.agents.base import PrescriptionSnapshot
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity


class SafetyAgent(DeterministicAgent):
    def __init__(self, *, phase: Literal["initial", "final"] = "initial"):
        self.phase = phase
        self.agent_name = "initial_safety_agent" if phase == "initial" else "final_safety_agent"

    def run(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        return self._run_initial(snapshot, prior_results) if self.phase == "initial" else self._run_final(snapshot, prior_results)

    def _run_initial(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=self.agent_name,
            input_event_id="prescription.snapshot",
            output_event_id="initial_safety.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        findings: list[AgentFinding] = []
        active_medications = {str(item.get("name", "")).lower(): item for item in snapshot.active_medications}
        allergies = {str(item.get("substance", "")).lower(): item for item in snapshot.allergies}
        diagnoses = [diagnosis.lower() for diagnosis in snapshot.diagnoses]

        seen_medications: set[str] = set()
        for item in snapshot.items:
            medication_name = str(item.get("medication", "")).lower()
            item_id = int(item["id"])
            if medication_name in seen_medications:
                findings.append(
                    AgentFinding(
                        alert_type="duplicate_medication_entry",
                        severity=AlertSeverity.MEDIUM,
                        title="Duplicate medication entry detected",
                        technical_reason="The same medication appears more than once in the draft prescription.",
                        clinician_message="Duplicate medication entries may create avoidable confusion in this prototype review.",
                        recommendation="DISPLAY",
                        blocking=False,
                        signals=[medication_name],
                        confidence=0.76,
                        prescription_item_id=item_id,
                    )
                )
            seen_medications.add(medication_name)

            if medication_name == "ibuprofen" and "warfarin" in active_medications:
                findings.append(
                    AgentFinding(
                        alert_type="warfarin_nsaid_bleeding_risk",
                        severity=AlertSeverity.HIGH,
                        title="Ibuprofen may increase bleeding risk with warfarin",
                        technical_reason=(
                            "Prototype safety rules detected ibuprofen in the draft prescription and warfarin in active medications."
                        ),
                        clinician_message=(
                            "Ibuprofen plus warfarin is treated as a high-risk simulated combination in this prototype."
                        ),
                        recommendation="ESCALATE",
                        blocking=True,
                        signals=["ibuprofen", "warfarin"],
                        evidence_used=[{"type": "local_rule", "label": "Simulated interaction rule"}],
                        confidence=0.92,
                        prescription_item_id=item_id,
                    )
                )

            if medication_name == "ibuprofen" and any("kidney" in diagnosis for diagnosis in diagnoses):
                findings.append(
                    AgentFinding(
                        alert_type="ibuprofen_ckd_renal_risk",
                        severity=AlertSeverity.HIGH,
                        title="Ibuprofen may increase renal risk in chronic kidney disease",
                        technical_reason="Prototype safety rules detected ibuprofen with a stored chronic kidney disease diagnosis.",
                        clinician_message="Ibuprofen is flagged as a high-risk prototype medication for the seeded CKD scenario.",
                        recommendation="ESCALATE",
                        blocking=True,
                        signals=["ibuprofen", "chronic kidney disease"],
                        evidence_used=[{"type": "local_rule", "label": "Simulated CKD risk rule"}],
                        confidence=0.89,
                        prescription_item_id=item_id,
                    )
                )

            if medication_name == "amoxicillin" and "amoxicillin" in allergies:
                findings.append(
                    AgentFinding(
                        alert_type="amoxicillin_allergy_risk",
                        severity=AlertSeverity.CRITICAL,
                        title="Amoxicillin conflicts with recorded allergy",
                        technical_reason="Prototype safety rules detected amoxicillin in the draft and amoxicillin in stored allergy data.",
                        clinician_message="Amoxicillin is blocked in this prototype when the seeded allergy is present.",
                        recommendation="ESCALATE",
                        blocking=True,
                        signals=["amoxicillin allergy"],
                        evidence_used=[{"type": "local_rule", "label": "Simulated allergy rule"}],
                        confidence=0.97,
                        prescription_item_id=item_id,
                    )
                )

        if findings:
            decision = "ESCALATE"
            action = "Create deterministic prototype alert findings."
            confidence = max(finding.confidence for finding in findings)
        else:
            decision = "SUPPRESS"
            action = "No supported prototype medication risks detected."
            confidence = 0.95

        return step.finish(
            status=AgentExecutionStatus.COMPLETED,
            confidence=confidence,
            evidence={"rule_pack": "stage2_initial_safety_v1"},
            recommendation={"next_step": "context_agent"},
            observation="Prototype initial safety review completed against stored medications, allergies, and diagnoses.",
            decision=decision,
            action=action,
            explanation="Only explicitly supported prototype risks were evaluated. No general clinical reasoning was performed.",
            findings=findings,
            metadata={"prototype_label": "Simulated prototype medication safety analysis. Requires clinician review."},
        )

    def _run_final(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=self.agent_name,
            input_event_id="federated.output",
            output_event_id="final_safety.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        context_result = prior_results["context_agent"]
        initial_safety = prior_results["initial_safety_agent"]
        learning_result = prior_results["learning_agent"]

        carried_findings = [finding.alert_type for finding in initial_safety.findings]
        missing_evidence = [entry for finding in context_result.findings for entry in finding.missing_evidence]
        blocking_alert_types = [
            finding.alert_type for finding in [*context_result.findings, *initial_safety.findings] if finding.blocking
        ]

        blocking_reasons: list[str] = []
        if missing_evidence:
            blocking_reasons.append("missing_evidence")
        if any(finding.severity in {AlertSeverity.HIGH, AlertSeverity.CRITICAL} for finding in initial_safety.findings):
            blocking_reasons.append("high_risk_medication")
        if learning_result.status in {AgentExecutionStatus.FAILED, AgentExecutionStatus.TIMED_OUT}:
            blocking_reasons.append("federated_evidence_unavailable")

        finalisation_blocked = bool(blocking_reasons)
        decision = "BLOCK_FINALISATION" if finalisation_blocked else "ALLOW_FINALISATION"
        status = AgentExecutionStatus.ABSTAINED if "missing_evidence" in blocking_reasons else AgentExecutionStatus.COMPLETED

        explanation = (
            "Final safety decision owned by the safety agent after reconciling initial medication risks, "
            "context completeness, and simulated federated evidence."
        )

        return step.finish(
            status=status,
            confidence=0.93 if finalisation_blocked else 0.97,
            evidence={
                "carried_findings": carried_findings,
                "missing_evidence": missing_evidence,
                "federated_signal": learning_result.metadata.get("failure_boundary_signal"),
            },
            recommendation={
                "finalisation_blocked": finalisation_blocked,
                "blocking_reasons": blocking_reasons,
                "blocking_alert_types": blocking_alert_types,
            },
            observation="Prototype final safety agent reconciled the full deterministic review context.",
            decision=decision,
            action="Own the final prototype safety disposition and expose structured blocking reasons.",
            explanation=explanation,
            findings=[],
            metadata={
                "finalisation_blocked": finalisation_blocked,
                "blocking_reasons": blocking_reasons,
                "blocking_alert_types": blocking_alert_types,
                "requires_new_review_after_change": True,
            },
        )
