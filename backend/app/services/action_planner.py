from dataclasses import asdict, dataclass

from backend.app.services.evidence_analyzer import EvidenceReviewDecision


@dataclass
class ActionPlanTask:
    priority: int
    severity: str
    title: str
    reason: str
    recommended_action: str
    expected_outcome: str

    def to_dict(self) -> dict[str, object]:
        return asdict(self)


def generate_action_plan(review: EvidenceReviewDecision) -> list[ActionPlanTask]:
    tasks: list[ActionPlanTask] = []

    if review.clinical_validation_status != "Established":
        tasks.append(
            ActionPlanTask(
                priority=len(tasks) + 1,
                severity="Critical",
                title="External Validation",
                reason="Clinical readiness is not established.",
                recommended_action="Perform independent validation across multiple institutions.",
                expected_outcome="Increase confidence in generalization before readiness claims.",
            )
        )

    if review.calibration_status != "Complete":
        tasks.append(
            ActionPlanTask(
                priority=len(tasks) + 1,
                severity="High",
                title="Calibration Study",
                reason="Prediction thresholds or calibration evidence are incomplete.",
                recommended_action="Run calibration and threshold analysis with persisted probabilities.",
                expected_outcome="Improve reliability and interpretability of model decisions.",
            )
        )

    if review.privacy_status != "Protected":
        tasks.append(
            ActionPlanTask(
                priority=len(tasks) + 1,
                severity="High",
                title="Privacy Audit",
                reason="Privacy evidence is partial or missing.",
                recommended_action="Document privacy workflow, audit trail, and raw-data movement controls.",
                expected_outcome="Increase governance transparency.",
            )
        )

    if review.explainability_status != "Available":
        tasks.append(
            ActionPlanTask(
                priority=len(tasks) + 1,
                severity="Medium",
                title="Explainability Review",
                reason="Explainability artifacts are not fully available.",
                recommended_action="Attach explanation evidence and human-review notes.",
                expected_outcome="Support technical review and error analysis.",
            )
        )

    tasks.append(
        ActionPlanTask(
            priority=len(tasks) + 1,
            severity="Medium",
            title="Compliance Gap Review",
            reason="HIPAA/GDPR certification and deployment approvals are not established.",
            recommended_action="Maintain explicit clinical, compliance, and deployment boundaries.",
            expected_outcome="Prevent unsupported production or clinical claims.",
        )
    )
    tasks.append(
        ActionPlanTask(
            priority=len(tasks) + 1,
            severity="Low",
            title="Evidence Package Export",
            reason="Evidence should remain inspectable by administrators, researchers, and reviewers.",
            recommended_action="Export the artifact, evidence review, and action plan as a review package.",
            expected_outcome="Improve reproducibility and stakeholder review.",
        )
    )

    return tasks
