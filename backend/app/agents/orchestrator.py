from __future__ import annotations

import hashlib
import json
import logging
from datetime import UTC
from datetime import datetime

from backend.app.agents.base import AgentFinding
from backend.app.agents.base import AgentStepResult
from backend.app.agents.base import DeterministicAgent
from backend.app.agents.base import PrescriptionSnapshot
from backend.app.agents.context_agent import ContextAgent
from backend.app.agents.explainability_agent import ExplainabilityAgent
from backend.app.agents.federated import FederatedEvidenceAgent
from backend.app.agents.safety_agent import SafetyAgent
from backend.app.models.clinical import AgentEventType
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import ClinicalAlert
from backend.app.models.clinical import Prescription
from backend.app.repositories.clinical import ClinicalRepository

logger = logging.getLogger(__name__)


class AgentOrchestrator:
    def __init__(self, repository: ClinicalRepository):
        self.repository = repository
        self.initial_safety_agent = SafetyAgent(phase="initial")
        self.context_agent = ContextAgent()
        self.learning_agent = FederatedEvidenceAgent()
        self.final_safety_agent = SafetyAgent(phase="final")
        self.explainability_agent = ExplainabilityAgent()

    def build_signature(self, prescription: Prescription) -> str:
        payload = {
            "prescription_id": prescription.id,
            "patient_id": prescription.patient_id,
            "hospital_id": prescription.hospital_id,
            "items": [
                {
                    "medication_id": item.medication_id,
                    "dose": item.dose,
                    "unit": item.unit,
                    "frequency": item.frequency,
                    "duration": item.duration,
                    "route": item.route,
                    "instructions": item.instructions,
                }
                for item in sorted(prescription.items, key=lambda current: current.id)
            ],
            "patient_context": {
                "diagnoses": prescription.patient.diagnoses,
                "allergies": prescription.patient.allergies,
                "relevant_labs": prescription.patient.relevant_labs,
                "active_medications": prescription.patient.active_medications,
            },
        }
        encoded = json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()

    def build_snapshot(self, prescription: Prescription) -> PrescriptionSnapshot:
        return PrescriptionSnapshot(
            prescription_id=prescription.id,
            hospital_id=prescription.hospital_id,
            patient_id=prescription.patient.id,
            patient_name=prescription.patient.name,
            diagnoses=list(prescription.patient.diagnoses),
            allergies=list(prescription.patient.allergies),
            relevant_labs=list(prescription.patient.relevant_labs),
            active_medications=list(prescription.patient.active_medications),
            items=[
                {
                    "id": item.id,
                    "medication": item.medication.generic_name,
                    "dose": item.dose,
                    "unit": item.unit,
                    "frequency": item.frequency,
                    "duration": item.duration,
                    "route": item.route,
                    "instructions": item.instructions,
                }
                for item in prescription.items
            ],
            formulary_profile=dict(prescription.hospital.formulary_profile),
        )

    async def review(self, prescription: Prescription) -> dict[str, object]:
        signature = self.build_signature(prescription)
        if prescription.last_review_signature == signature and prescription.last_review_run_id:
            return await self._build_existing_response(prescription, prescription.last_review_run_id, signature)

        run_id = f"run_rx_{prescription.id}_{signature[:12]}"
        correlation_id = f"rx_{prescription.id}"
        snapshot = self.build_snapshot(prescription)
        root_started_at = datetime.now(UTC)

        root_event = await self.repository.create_agent_event(
            run_id=run_id,
            correlation_id=correlation_id,
            parent_event_id=None,
            prescription_id=prescription.id,
            hospital_id=prescription.hospital_id,
            agent_name="agent_orchestrator",
            event_type=AgentEventType.ORCHESTRATION_STARTED,
            execution_status=AgentExecutionStatus.RUNNING,
            review_signature=signature,
            input_summary={"prescription_id": prescription.id, "prototype": True, "signature": signature[:12]},
            observation="Agent orchestrator started the deterministic Stage 2 simulated prototype review.",
            decision="Execute Initial Safety -> Context -> Federated Evidence -> Final Safety -> Explainability.",
            action="Start review run and record structured trace events.",
            explanation="Prototype only. Not for clinical use.",
            confidence=1.0,
            evidence_references=[{"type": "prototype", "label": "Deterministic Stage 2 review contract"}],
            started_at=root_started_at,
            completed_at=None,
        )

        results: dict[str, AgentStepResult] = {}
        step_specs: list[tuple[DeterministicAgent, AgentEventType]] = [
            (self.initial_safety_agent, AgentEventType.INITIAL_SAFETY_ASSESSMENT_COMPLETED),
            (self.context_agent, AgentEventType.CONTEXT_ASSESSMENT_COMPLETED),
            (self.learning_agent, AgentEventType.FEDERATED_EVIDENCE_RETRIEVED),
            (self.final_safety_agent, AgentEventType.FINAL_SAFETY_ASSESSMENT_COMPLETED),
            (self.explainability_agent, AgentEventType.EXPLAINABILITY_GENERATED),
        ]

        hard_failure = False
        terminal_error: Exception | None = None
        try:
            for agent, event_type in step_specs:
                result = self._execute_step(agent, snapshot, results)
                results[result.agent_name] = result
                await self._record_agent_step(
                    prescription=prescription,
                    run_id=run_id,
                    correlation_id=correlation_id,
                    review_signature=signature,
                    parent_event_id=root_event.id,
                    event_type=event_type,
                    result=result,
                )
                self._log_step(run_id, prescription.id, result)
                if result.status in {AgentExecutionStatus.FAILED, AgentExecutionStatus.TIMED_OUT}:
                    hard_failure = True
                if agent.agent_name == "final_safety_agent" and hard_failure:
                    break

            if "final_safety_agent" not in results:
                fallback = self._failed_final_safety(snapshot, results, "final safety step was skipped after an upstream failure")
                results[fallback.agent_name] = fallback
                await self._record_agent_step(
                    prescription=prescription,
                    run_id=run_id,
                    correlation_id=correlation_id,
                    review_signature=signature,
                    parent_event_id=root_event.id,
                    event_type=AgentEventType.FINAL_SAFETY_ASSESSMENT_COMPLETED,
                    result=fallback,
                )

            if "explainability_agent" not in results:
                explain_result = self.explainability_agent.run(snapshot, results)
                results[explain_result.agent_name] = explain_result
                await self._record_agent_step(
                    prescription=prescription,
                    run_id=run_id,
                    correlation_id=correlation_id,
                    review_signature=signature,
                    parent_event_id=root_event.id,
                    event_type=AgentEventType.EXPLAINABILITY_GENERATED,
                    result=explain_result,
                )

            alerts = await self._persist_alerts(prescription, run_id, results)
            final_safety = results["final_safety_agent"]
            final_status = AgentExecutionStatus.FAILED if hard_failure else AgentExecutionStatus.COMPLETED
            await self.repository.create_agent_event(
                run_id=run_id,
                correlation_id=correlation_id,
                parent_event_id=root_event.id,
                prescription_id=prescription.id,
                hospital_id=prescription.hospital_id,
                agent_name="agent_orchestrator",
                event_type=AgentEventType.ORCHESTRATION_COMPLETED,
                execution_status=final_status,
                review_signature=signature,
                input_summary={
                    "alert_count": len(alerts),
                    "finalisation_blocked": final_safety.metadata.get("finalisation_blocked", True),
                    "fallbacks": [name for name, result in results.items() if result.fallback_used],
                },
                observation="Deterministic Stage 2 review completed and alerts were persisted.",
                decision="Deliver structured review bundle to the doctor workflow.",
                action="Persist final review metadata, conflict-resolution output, and prototype labels.",
                explanation=results["explainability_agent"].explanation,
                confidence=results["explainability_agent"].confidence,
                evidence_references=[{"type": "prototype_limitation", "label": str(line)} for line in results["learning_agent"].metadata.get("limitations", [])],
                started_at=root_started_at,
                completed_at=datetime.now(UTC),
            )
            root_event.execution_status = final_status
            root_event.completed_at = datetime.now(UTC)
            prescription.last_review_signature = signature
            prescription.last_review_run_id = run_id
            prescription.last_reviewed_at = datetime.now(UTC)
            await self.repository.commit()
            return await self._build_response(prescription, run_id, signature, results, alerts)
        except Exception as exc:
            terminal_error = exc
            await self.repository.create_agent_event(
                run_id=run_id,
                correlation_id=correlation_id,
                parent_event_id=root_event.id,
                prescription_id=prescription.id,
                hospital_id=prescription.hospital_id,
                agent_name="agent_orchestrator",
                event_type=AgentEventType.ORCHESTRATION_COMPLETED,
                execution_status=AgentExecutionStatus.FAILED,
                review_signature=signature,
                input_summary={"error": type(exc).__name__},
                observation="Deterministic Stage 2 review failed before completion.",
                decision="Block finalisation until the failure is resolved.",
                action="Persist failure state as visible prototype review output.",
                explanation=str(exc),
                confidence=0.0,
                evidence_references=[{"type": "failure", "label": "Prototype agent execution failure"}],
                started_at=root_started_at,
                completed_at=datetime.now(UTC),
            )
            await self.repository.create_alert(
                prescription_id=prescription.id,
                prescription_item_id=None,
                alert_type="agent_execution_failure",
                severity=AlertSeverity.HIGH,
                title="Prototype review failed",
                technical_reason="The deterministic prototype agent sequence failed before producing a complete review.",
                clinician_explanation="Review failed and finalisation remains blocked until the issue is resolved.",
                recommendation="ABSTAIN_AND_REFER",
                confidence=0.0,
                decision=None,
                review_run_id=run_id,
                is_blocking=True,
                evidence_source=[{"type": "prototype_failure", "label": str(exc)}],
                status=AlertStatus.OPEN,
            )
            root_event.execution_status = AgentExecutionStatus.FAILED
            root_event.completed_at = datetime.now(UTC)
            prescription.last_review_signature = signature
            prescription.last_review_run_id = run_id
            prescription.last_reviewed_at = datetime.now(UTC)
            await self.repository.commit()
            raise
        finally:
            if terminal_error is not None:
                logger.exception("stage2_orchestration_failed", extra={"run_id": run_id, "prescription_id": prescription.id})

    def _execute_step(
        self,
        agent: DeterministicAgent,
        snapshot: PrescriptionSnapshot,
        prior_results: dict[str, AgentStepResult],
    ) -> AgentStepResult:
        dependencies_failed = any(
            result.status in {AgentExecutionStatus.FAILED, AgentExecutionStatus.TIMED_OUT} for result in prior_results.values()
        )
        if dependencies_failed and agent.agent_name not in {"final_safety_agent", "explainability_agent"}:
            return self._skipped_result(agent, snapshot, "Skipped because an upstream agent failed or timed out.")

        try:
            result = agent.run(snapshot, prior_results)
        except Exception as exc:
            if agent.agent_name == "learning_agent":
                return self._learning_fallback(snapshot, prior_results, exc)
            if agent.agent_name == "final_safety_agent":
                return self._failed_final_safety(snapshot, prior_results, str(exc))
            return self._failed_result(agent, snapshot, exc)

        if result.duration_ms is not None and result.duration_ms > agent.timeout_ms:
            if agent.agent_name == "learning_agent":
                return self._learning_timeout_fallback(snapshot, prior_results, result.duration_ms)
            return result.model_copy(
                update={
                    "status": AgentExecutionStatus.TIMED_OUT,
                    "errors": [f"{agent.agent_name} exceeded timeout budget of {agent.timeout_ms}ms"],
                }
            )
        return result

    def _failed_result(self, agent: DeterministicAgent, snapshot: PrescriptionSnapshot, exc: Exception) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=agent.agent_name,
            input_event_id="failure.input",
            output_event_id="failure.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        return step.finish(
            status=AgentExecutionStatus.FAILED,
            confidence=0.0,
            evidence={"exception_type": type(exc).__name__},
            recommendation={"next_step": "final_safety_agent"},
            errors=[str(exc)],
            observation=f"{agent.agent_name} failed during deterministic execution.",
            decision="FAIL",
            action="Record the failed step and block finalisation.",
            explanation="Prototype deterministic fallback recorded a failed agent step.",
            findings=[],
            metadata={"prototype_failure": True},
        )

    def _skipped_result(self, agent: DeterministicAgent, snapshot: PrescriptionSnapshot, reason: str) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name=agent.agent_name,
            input_event_id="skip.input",
            output_event_id="skip.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        return step.finish(
            status=AgentExecutionStatus.SKIPPED,
            confidence=0.0,
            evidence={"reason": reason},
            recommendation={"next_step": "final_safety_agent"},
            observation=reason,
            decision="SKIP",
            action="Preserve an explicit skipped state in the review trace.",
            explanation="The deterministic orchestrator skipped this step because it could no longer contribute safely.",
            findings=[],
            metadata={"skipped": True},
        )

    def _learning_fallback(
        self,
        snapshot: PrescriptionSnapshot,
        prior_results: dict[str, AgentStepResult],
        exc: Exception,
    ) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name="learning_agent",
            input_event_id="context.output",
            output_event_id="federated.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        context_findings = prior_results.get("context_agent", AgentStepResult.pending(
            agent_name="context_agent",
            input_event_id="none",
            output_event_id="none",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )).findings
        failure_boundary_signal = "evidence_incomplete_requires_abstention" if context_findings else "fallback_due_to_provider_failure"
        return step.finish(
            status=AgentExecutionStatus.COMPLETED,
            confidence=0.35,
            evidence={"fallback_exception": type(exc).__name__},
            recommendation={"next_step": "final_safety_agent"},
            errors=[str(exc)],
            observation="Federated evidence provider failed, so a deterministic fallback evidence bundle was produced.",
            decision="RETURN_FALLBACK_EVIDENCE",
            action="Continue the review using the safe fallback evidence contract.",
            explanation="The simulated federated provider failed, so the review continued with a deterministic fallback.",
            findings=[],
            metadata={
                "evidence_type": "simulated_federated_prototype",
                "supporting_hospital_count": 0,
                "similar_case_count": 0,
                "failure_boundary_signal": failure_boundary_signal,
                "limitations": [
                    "Simulated prototype evidence only.",
                    "No real hospital data was accessed.",
                    "Federated evidence provider fell back to deterministic local metadata.",
                ],
            },
            fallback_used=True,
        )

    def _learning_timeout_fallback(
        self,
        snapshot: PrescriptionSnapshot,
        prior_results: dict[str, AgentStepResult],
        duration_ms: int,
    ) -> AgentStepResult:
        timeout_exc = RuntimeError(f"learning_agent timed out after {duration_ms}ms")
        return self._learning_fallback(snapshot, prior_results, timeout_exc).model_copy(
            update={"status": AgentExecutionStatus.TIMED_OUT}
        )

    def _failed_final_safety(
        self,
        snapshot: PrescriptionSnapshot,
        prior_results: dict[str, AgentStepResult],
        reason: str,
    ) -> AgentStepResult:
        step = AgentStepResult.pending(
            agent_name="final_safety_agent",
            input_event_id="fallback.input",
            output_event_id="final_safety.output",
            correlation_id=f"rx_{snapshot.prescription_id}",
        )
        blocking_alert_types = [
            finding.alert_type
            for result in prior_results.values()
            for finding in result.findings
            if isinstance(finding, AgentFinding) and finding.blocking
        ]
        return step.finish(
            status=AgentExecutionStatus.FAILED,
            confidence=0.0,
            evidence={"reason": reason},
            recommendation={
                "finalisation_blocked": True,
                "blocking_reasons": ["final_safety_failure"],
                "blocking_alert_types": blocking_alert_types,
            },
            errors=[reason],
            observation="Final safety decision could not be produced normally, so the orchestrator blocked finalisation.",
            decision="BLOCK_FINALISATION",
            action="Persist a deterministic final safety failure state.",
            explanation="The safety agent exclusively owns the final disposition, so failure defaults to a blocking outcome.",
            findings=[],
            metadata={
                "finalisation_blocked": True,
                "blocking_reasons": ["final_safety_failure"],
                "blocking_alert_types": blocking_alert_types,
            },
            fallback_used=True,
        )

    def _log_step(self, run_id: str, prescription_id: int, result: AgentStepResult) -> None:
        logger.info(
            "stage2_agent_step",
            extra={
                "run_id": run_id,
                "prescription_id": prescription_id,
                "agent_name": result.agent_name,
                "status": result.status.value if hasattr(result.status, "value") else result.status,
                "duration_ms": result.duration_ms,
                "fallback_used": result.fallback_used,
                "finding_count": len(result.findings),
            },
        )

    async def _record_agent_step(
        self,
        *,
        prescription: Prescription,
        run_id: str,
        correlation_id: str,
        review_signature: str,
        parent_event_id: int,
        event_type: AgentEventType,
        result: AgentStepResult,
    ) -> None:
        await self.repository.create_agent_event(
            run_id=run_id,
            correlation_id=correlation_id,
            parent_event_id=parent_event_id,
            prescription_id=prescription.id,
            hospital_id=prescription.hospital_id,
            agent_name=result.agent_name,
            event_type=event_type,
            execution_status=result.status,
            review_signature=review_signature,
            input_summary={
                "finding_count": len(result.findings),
                "fallback_used": result.fallback_used,
                "errors": result.errors,
                **result.metadata,
            },
            observation=result.observation,
            decision=result.decision,
            action=result.action,
            explanation=result.explanation,
            confidence=result.confidence,
            evidence_references=[reference for finding in result.findings for reference in finding.evidence_used] + [result.evidence],
            started_at=result.started_at,
            completed_at=result.completed_at,
        )

    async def _persist_alerts(
        self,
        prescription: Prescription,
        run_id: str,
        results: dict[str, AgentStepResult],
    ) -> list[ClinicalAlert]:
        alerts: list[ClinicalAlert] = []
        explanation = results["explainability_agent"].metadata["doctor_facing_explanation"]
        learning_metadata = results["learning_agent"].metadata
        for result_key in ["context_agent", "initial_safety_agent"]:
            for finding in results[result_key].findings:
                alerts.append(
                    await self.repository.create_alert(
                        prescription_id=prescription.id,
                        prescription_item_id=finding.prescription_item_id,
                        alert_type=finding.alert_type,
                        severity=finding.severity,
                        title=finding.title,
                        technical_reason=finding.technical_reason,
                        clinician_explanation=explanation,
                        recommendation=finding.recommendation,
                        confidence=finding.confidence,
                        decision=None,
                        review_run_id=run_id,
                        is_blocking=finding.blocking,
                        evidence_source=[
                            {"type": "simulated_federated_prototype", **learning_metadata},
                            {"type": "final_safety", **results["final_safety_agent"].metadata},
                            *finding.evidence_used,
                        ],
                        status=AlertStatus.OPEN,
                    )
                )
        return alerts

    async def _build_existing_response(self, prescription: Prescription, run_id: str, signature: str) -> dict[str, object]:
        alerts = await self.repository.list_current_alerts_for_run(prescription.id, run_id)
        events = await self.repository.get_run_events(run_id)
        explain_event = next((event for event in reversed(events) if event.agent_name == "explainability_agent"), None)
        explanation = explain_event.explanation if explain_event else "Prototype explanation unavailable."
        final_event = next((event for event in reversed(events) if event.agent_name == "final_safety_agent"), None)
        orchestration = final_event.input_summary if final_event else {}
        return {
            "run_id": run_id,
            "correlation_id": f"rx_{prescription.id}",
            "prescription_id": prescription.id,
            "review_signature": signature,
            "prototype_label": "Simulated prototype review reused because the prescription has not changed.",
            "requires_clinician_review": True,
            "finalisation_blocked": any(alert.is_blocking and alert.status not in {AlertStatus.RESOLVED, AlertStatus.OVERRIDDEN} for alert in alerts),
            "alerts": alerts,
            "explanation": explanation,
            "evidence_summary": {"evidence_type": "simulated_federated_prototype", "idempotent_reuse": True},
            "missing_evidence": [alert.title for alert in alerts if alert.recommendation == "REQUEST_INFORMATION"],
            "agent_sequence": [event.agent_name for event in events if event.agent_name != "agent_orchestrator"],
            "orchestration": orchestration,
        }

    async def _build_response(
        self,
        prescription: Prescription,
        run_id: str,
        signature: str,
        results: dict[str, AgentStepResult],
        alerts: list[ClinicalAlert],
    ) -> dict[str, object]:
        final_safety = results["final_safety_agent"]
        return {
            "run_id": run_id,
            "correlation_id": f"rx_{prescription.id}",
            "prescription_id": prescription.id,
            "review_signature": signature,
            "prototype_label": "Simulated prototype review. Requires clinician review and is not for clinical use.",
            "requires_clinician_review": True,
            "finalisation_blocked": bool(final_safety.metadata.get("finalisation_blocked", True)),
            "alerts": alerts,
            "explanation": results["explainability_agent"].metadata["doctor_facing_explanation"],
            "evidence_summary": results["learning_agent"].metadata,
            "missing_evidence": [entry for finding in results["context_agent"].findings for entry in finding.missing_evidence],
            "agent_sequence": [
                "initial_safety_agent",
                "context_agent",
                "learning_agent",
                "final_safety_agent",
                "explainability_agent",
            ],
            "orchestration": {
                "finalisation_blocked": bool(final_safety.metadata.get("finalisation_blocked", True)),
                "blocking_reasons": list(final_safety.metadata.get("blocking_reasons", [])),
                "fallback_agents": [name for name, result in results.items() if result.fallback_used],
                "terminal_status": "FAILED"
                if any(result.status in {AgentExecutionStatus.FAILED, AgentExecutionStatus.TIMED_OUT} for result in results.values())
                else "COMPLETED",
            },
        }
