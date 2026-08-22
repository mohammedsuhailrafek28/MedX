from __future__ import annotations

from backend.app.agents.base import AgentStepResult
from backend.app.agents.base import DeterministicAgent
from backend.app.agents.base import PrescriptionSnapshot
from backend.app.models.clinical import AgentExecutionStatus


class ExplainabilityAgent(DeterministicAgent):
    agent_name = "explainability_agent"

    def run(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=self.agent_name,
            input_event_id="final_safety.output",
            output_event_id="explainability.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        context_result = prior_results["context_agent"]
        safety_result = prior_results["initial_safety_agent"]
        learning_result = prior_results["learning_agent"]
        final_safety_result = prior_results["final_safety_agent"]

        detected = [finding.title for finding in safety_result.findings] or ["No supported prototype medication risks detected"]
        missing = [item for finding in context_result.findings for item in finding.missing_evidence]
        evidence_lines = learning_result.metadata.get("limitations", [])
        recommendation = "Revise the prescription or document a justified override."
        if missing:
            recommendation = "Provide the missing evidence and repeat the review before finalisation."
        elif not safety_result.findings:
            recommendation = "Clinician review is still required, but no supported prototype risk rule was triggered."

        explanation_parts = [
            "Detected: " + "; ".join(detected) + ".",
            "Why it matters: prototype safety rules only evaluate seeded medication-risk patterns and missing evidence paths.",
            "Evidence used: " + learning_result.metadata.get("evidence_type", "simulated_federated_prototype") + ".",
        ]
        if missing:
            explanation_parts.append("Missing evidence: " + ", ".join(missing) + ".")
        if final_safety_result.metadata.get("blocking_reasons"):
            explanation_parts.append(
                "Final safety decision: "
                + ", ".join(str(entry) for entry in final_safety_result.metadata["blocking_reasons"])
                + "."
            )
        explanation_parts.append("Recommended next action: " + recommendation)
        explanation_parts.append("Limitations: " + " ".join(str(line) for line in evidence_lines))

        text = " ".join(explanation_parts)
        return step.finish(
            status=AgentExecutionStatus.COMPLETED,
            confidence=0.88 if safety_result.findings else 0.78,
            evidence={"explanation_style": "deterministic_structured_summary"},
            recommendation={"next_step": "deliver_review"},
            observation="Doctor-facing explanation generated from deterministic structured findings.",
            decision="EXPLAIN",
            action="Return concise explanation text and limitations.",
            explanation=text,
            findings=[],
            metadata={"doctor_facing_explanation": text},
        )
