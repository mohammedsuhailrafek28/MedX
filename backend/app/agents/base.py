from __future__ import annotations

from datetime import UTC
from datetime import datetime
from time import perf_counter
from typing import Literal

from pydantic import BaseModel
from pydantic import ConfigDict
from pydantic import Field

from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AgentExecutionStatus


class PrescriptionSnapshot(BaseModel):
    prescription_id: int
    hospital_id: int
    patient_id: int
    patient_name: str
    diagnoses: list[str]
    allergies: list[dict[str, object]]
    relevant_labs: list[dict[str, object]]
    active_medications: list[dict[str, object]]
    items: list[dict[str, object]]
    formulary_profile: dict[str, object]


class AgentFinding(BaseModel):
    alert_type: str
    severity: AlertSeverity
    title: str
    technical_reason: str
    clinician_message: str
    recommendation: Literal["SUPPRESS", "DISPLAY", "ESCALATE", "REQUEST_INFORMATION", "ABSTAIN_AND_REFER"]
    blocking: bool
    signals: list[str] = Field(default_factory=list)
    evidence_used: list[dict[str, object]] = Field(default_factory=list)
    missing_evidence: list[str] = Field(default_factory=list)
    confidence: float = 0.5
    prescription_item_id: int | None = None


class AgentStepResult(BaseModel):
    model_config = ConfigDict(use_enum_values=True)

    agent_name: str
    status: AgentExecutionStatus
    input_event_id: str
    output_event_id: str
    correlation_id: str
    started_at: datetime
    completed_at: datetime | None
    duration_ms: int | None
    confidence: float | None
    evidence: dict[str, object] = Field(default_factory=dict)
    recommendation: dict[str, object] | None = None
    errors: list[str] = Field(default_factory=list)
    observation: str = ""
    decision: str = ""
    action: str = ""
    explanation: str = ""
    findings: list[AgentFinding] = Field(default_factory=list)
    metadata: dict[str, object] = Field(default_factory=dict)
    fallback_used: bool = False

    @classmethod
    def pending(
        cls,
        *,
        agent_name: str,
        input_event_id: str,
        output_event_id: str,
        correlation_id: str,
    ) -> "AgentStepResult":
        return cls(
            agent_name=agent_name,
            status=AgentExecutionStatus.RUNNING,
            input_event_id=input_event_id,
            output_event_id=output_event_id,
            correlation_id=correlation_id,
            started_at=datetime.now(UTC),
            completed_at=None,
            duration_ms=None,
            confidence=None,
        )

    def finish(
        self,
        *,
        status: AgentExecutionStatus,
        confidence: float | None,
        evidence: dict[str, object] | None = None,
        recommendation: dict[str, object] | None = None,
        errors: list[str] | None = None,
        observation: str,
        decision: str,
        action: str,
        explanation: str,
        findings: list[AgentFinding] | None = None,
        metadata: dict[str, object] | None = None,
        fallback_used: bool = False,
    ) -> "AgentStepResult":
        completed_at = datetime.now(UTC)
        return self.model_copy(
            update={
                "status": status,
                "completed_at": completed_at,
                "duration_ms": max(int((completed_at - self.started_at).total_seconds() * 1000), 0),
                "confidence": confidence,
                "evidence": evidence or {},
                "recommendation": recommendation,
                "errors": errors or [],
                "observation": observation,
                "decision": decision,
                "action": action,
                "explanation": explanation,
                "findings": findings or [],
                "metadata": metadata or {},
                "fallback_used": fallback_used,
            }
        )


class DeterministicAgent:
    agent_name = "agent"
    timeout_ms = 1500

    def run(self, snapshot: PrescriptionSnapshot, prior_results: dict[str, AgentStepResult]) -> AgentStepResult:
        raise NotImplementedError


class AgentTimer:
    def __init__(self) -> None:
        self._started = perf_counter()

    def duration_ms(self) -> int:
        return max(int((perf_counter() - self._started) * 1000), 0)
