from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.app.models.artifact import Artifact
from backend.app.models.audit import AuditEvent
from backend.app.models.claims import ClaimsSurface
from backend.app.models.collaboration import Collaboration
from backend.app.models.evidence import EvidenceSurface
from backend.app.models.healthcare_model import HealthcareModel
from backend.app.models.model_surfaces import ModelExplainabilitySurface, ModelHealthSurface
from backend.app.models.network import NetworkSurface
from backend.app.models.privacy_center import PrivacyCenterSurface
from backend.app.models.summary import MissionControlSummary
from backend.app.models.workspace import Workspace
from backend.app.services.artifact_service import get_artifact, list_artifacts
from backend.app.services.audit_service import list_audit_events
from backend.app.services.claims_service import get_claims_surface
from backend.app.services.collaboration_service import list_collaborations
from backend.app.services.evidence_service import get_evidence_surface
from backend.app.services.model_explainability_service import get_model_explainability_surface
from backend.app.services.model_health_service import get_model_health_surface
from backend.app.services.model_service import get_model, list_models
from backend.app.services.network_service import get_network_surface
from backend.app.services.privacy_center_service import get_privacy_center_surface
from backend.app.services.summary_service import get_mission_control_summary
from backend.app.services.workspace_service import get_workspace, list_workspaces


app = FastAPI(
    title="MedX Platform API",
    version="0.1.0",
    description="Lightweight JSON-backed API foundation for the MedX product platform MVP.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "medx-platform-api",
        "claimBoundary": "Platform API foundation only; no clinical prediction or hospital integration.",
    }


@app.get("/api/workspaces", response_model=list[Workspace])
def api_workspaces() -> list[Workspace]:
    return list_workspaces()


@app.get("/api/workspaces/{slug}", response_model=Workspace)
def api_workspace(slug: str) -> Workspace:
    workspace = get_workspace(slug)
    if workspace is None:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return workspace


@app.get("/api/models", response_model=list[HealthcareModel])
def api_models() -> list[HealthcareModel]:
    return list_models()


@app.get("/api/models/{slug}", response_model=HealthcareModel)
def api_model(slug: str) -> HealthcareModel:
    model = get_model(slug)
    if model is None:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@app.get("/api/artifacts", response_model=list[Artifact])
def api_artifacts() -> list[Artifact]:
    return list_artifacts()


@app.get("/api/artifacts/{slug}", response_model=Artifact)
def api_artifact(slug: str) -> Artifact:
    artifact = get_artifact(slug)
    if artifact is None:
        raise HTTPException(status_code=404, detail="Artifact not found")
    return artifact


@app.get("/api/audit-log", response_model=list[AuditEvent])
def api_audit_log() -> list[AuditEvent]:
    return list_audit_events()


@app.get("/api/mission-control/summary", response_model=MissionControlSummary)
def api_mission_control_summary() -> MissionControlSummary:
    return get_mission_control_summary()


@app.get("/api/collaborations", response_model=list[Collaboration])
def api_collaborations() -> list[Collaboration]:
    return list_collaborations()


@app.get("/api/collaborations/network", response_model=NetworkSurface)
def api_collaborations_network() -> NetworkSurface:
    return get_network_surface()


@app.get("/api/privacy-center", response_model=PrivacyCenterSurface)
def api_privacy_center() -> PrivacyCenterSurface:
    return get_privacy_center_surface()


@app.get("/api/evidence", response_model=EvidenceSurface)
def api_evidence() -> EvidenceSurface:
    return get_evidence_surface()


@app.get("/api/claims", response_model=ClaimsSurface)
def api_claims() -> ClaimsSurface:
    return get_claims_surface()


@app.get("/api/model-health/{model_slug}", response_model=ModelHealthSurface)
def api_model_health(model_slug: str) -> ModelHealthSurface:
    surface = get_model_health_surface(model_slug)
    if surface is None:
        raise HTTPException(status_code=404, detail="Model health surface not found")
    return surface


@app.get("/api/model-explainability/{model_slug}", response_model=ModelExplainabilitySurface)
def api_model_explainability(model_slug: str) -> ModelExplainabilitySurface:
    surface = get_model_explainability_surface(model_slug)
    if surface is None:
        raise HTTPException(status_code=404, detail="Model explainability surface not found")
    return surface
