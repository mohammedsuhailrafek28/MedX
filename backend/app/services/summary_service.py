from __future__ import annotations

from backend.app.models.summary import MissionControlSummary
from backend.app.services.model_service import list_models
from backend.app.services.workspace_service import list_workspaces


def get_mission_control_summary() -> MissionControlSummary:
    workspaces = list_workspaces()
    models = list_models()
    active_institutions = {member.name for workspace in workspaces for member in workspace.members}
    shared_models = {model.name for workspace in workspaces for model in workspace.models}
    evidence_reports = sum(workspace.evidenceReports for workspace in workspaces)
    monitored_models = [model for model in models if model.monitoringDemo.healthStatus != "Research Only"]
    stable_models = [model for model in models if model.monitoringDemo.healthStatus == "Stable"]
    needing_review = [model for model in models if model.monitoringDemo.healthStatus == "Needs Review"]
    drift_signals = sum(
        1
        for model in models
        for drift in model.monitoringDemo.institutionDrift
        if drift.severity != "Low"
    )

    return MissionControlSummary(
        activeInstitutions=len(active_institutions),
        collaborativeWorkspaces=len(workspaces),
        sharedModels=len(shared_models),
        evidenceReports=evidence_reports,
        modelsUnderMonitoring=len(monitored_models),
        privacyStatus="High" if workspaces else "Unavailable",
        stableModels=len(stable_models),
        modelsNeedingReview=len(needing_review),
        driftSignalsDetected=drift_signals,
        claimBoundary="Research prototype only; not diagnostic software, clinical deployment, compliance certification, or regulatory monitoring.",
    )
