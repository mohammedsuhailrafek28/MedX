from __future__ import annotations

from backend.app.agents.base import AgentStepResult
from backend.app.agents.base import DeterministicAgent
from backend.app.agents.base import PrescriptionSnapshot
from backend.app.models.clinical import AgentExecutionStatus


class FederatedEvidenceAgent(DeterministicAgent):
    agent_name = "learning_agent"

    def run(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=self.agent_name,
            input_event_id="context.output",
            output_event_id="federated.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )

        context_findings = prior_results["context_agent"].findings
        initial_safety = prior_results["initial_safety_agent"]
        safety_findings = initial_safety.findings

        supporting_hospital_count = 0
        similar_case_count = 0
        failure_boundary_signal = "low"
        confidence = 0.58

        if safety_findings:
            supporting_hospital_count = 7
            similar_case_count = 24
            failure_boundary_signal = "elevated_for_high_risk_override"
            confidence = 0.81

        if context_findings:
            failure_boundary_signal = "evidence_incomplete_requires_abstention"
            confidence = min(confidence, 0.67)

        decision = "RETURN_SIMULATED_EVIDENCE"
        status = AgentExecutionStatus.COMPLETED
        if context_findings and not safety_findings:
            decision = "ABSTAIN_AND_REFER"
            status = AgentExecutionStatus.ABSTAINED

        metadata = {
            "evidence_type": "simulated_federated_prototype",
            "supporting_hospital_count": supporting_hospital_count,
            "similar_case_count": similar_case_count,
            "failure_boundary_signal": failure_boundary_signal,
            "limitations": [
                "Simulated prototype evidence only.",
                "No real hospital data was accessed.",
                "No Flower federation or live model update occurred.",
            ],
        }

        return step.finish(
            status=status,
            confidence=confidence,
            evidence={"simulated_provider": "deterministic_contract_v2"},
            recommendation={"next_step": "final_safety_agent"},
            observation="Prototype learning agent returned deterministic simulated federated evidence metadata.",
            decision=decision,
            action="Attach simulated federated evidence and limitations to the review bundle.",
            explanation="This step is a placeholder for future federated learning and safe-abstention behavior.",
            findings=[],
            metadata=metadata,
        )
