import asyncio
import os
import sys

from fastapi import Depends, FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from backend.app.db import get_session
from backend.app.api.clinical import router as clinical_router
from backend.app.api.federation import router as federation_router
from backend.app.api.sentinel import router as sentinel_router
from backend.app.repositories.action_plan_repository import ActionPlanRepository
from backend.app.repositories.artifact_repository import ArtifactRepository
from backend.app.repositories.history_repository import EvidenceHistoryRepository
from backend.app.repositories.platform_repository import PlatformRepository
from backend.app.repositories.review_repository import EvidenceReviewRepository
from backend.app.schemas.action_plan import ActionPlanRead
from backend.app.schemas.artifact import ArtifactRead
from backend.app.schemas.audit import AuditEventRead
from backend.app.schemas.evidence_history import EvidenceHistoryItem
from backend.app.schemas.evidence_review import EvidenceReviewRead
from backend.app.schemas.healthcare_model import HealthcareModelCreate, HealthcareModelRead
from backend.app.schemas.summary import MissionControlLiveSummary
from backend.app.schemas.workspace import WorkspaceCreate, WorkspaceRead
from backend.app.services.action_planner import generate_action_plan
from backend.app.services.artifact_parser import parse_artifact_text
from backend.app.services.evidence_analyzer import EvidenceReviewDecision, analyze_evidence
from backend.app.services.storage import StorageValidationError, read_text_artifact, store_upload

app = FastAPI(title="MedX Evidence Platform API")
app.include_router(clinical_router)
app.include_router(federation_router)
app.include_router(sentinel_router)


def allowed_origins() -> list[str]:
    origins = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ]
    frontend_origin = os.getenv("FRONTEND_ORIGIN")
    if frontend_origin:
        origins.append(frontend_origin.rstrip("/"))
    return origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)


@app.get("/health")
async def health(session: AsyncSession = Depends(get_session)) -> dict[str, str]:
    database = "unreachable"
    migration_revision = "unknown"
    try:
        await session.execute(text("SELECT 1"))
        database = "reachable"
        result = await session.execute(text("SELECT version_num FROM alembic_version LIMIT 1"))
        migration_revision = result.scalar_one_or_none() or "unavailable"
    except Exception:
        database = "unreachable"
    return {
        "status": "ok",
        "service": "medx-evidence-platform",
        "database": database,
        "migration_revision": migration_revision,
    }


@app.post("/api/artifacts/upload", response_model=ArtifactRead)
async def upload_artifact(file: UploadFile, session: AsyncSession = Depends(get_session)):
    try:
        stored = await store_upload(file)
    except (StorageValidationError, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    artifact = await ArtifactRepository(session).create(source="upload", status="uploaded", **stored)
    await PlatformRepository(session).create_audit(
        event_type="artifact_uploaded",
        entity_type="artifact",
        entity_id=artifact.id,
        title="Artifact uploaded",
        description=f"{artifact.filename} was uploaded for deterministic evidence analysis.",
    )
    return artifact


@app.get("/api/artifacts", response_model=list[ArtifactRead])
async def list_artifacts(session: AsyncSession = Depends(get_session)):
    return await ArtifactRepository(session).list()


@app.get("/api/artifacts/{artifact_id}", response_model=ArtifactRead)
async def get_artifact(artifact_id: int, session: AsyncSession = Depends(get_session)):
    artifact = await ArtifactRepository(session).get(artifact_id)
    if artifact is None:
        raise HTTPException(status_code=404, detail="Artifact not found")
    return artifact


@app.post("/api/artifacts/{artifact_id}/analyze", response_model=EvidenceReviewRead)
async def analyze_artifact(artifact_id: int, session: AsyncSession = Depends(get_session)):
    artifact_repo = ArtifactRepository(session)
    artifact = await artifact_repo.get(artifact_id)
    if artifact is None:
        raise HTTPException(status_code=404, detail="Artifact not found")

    content = artifact.content_text or read_text_artifact(artifact.file_path)
    signals = parse_artifact_text(content, artifact.filename)
    decision = analyze_evidence(signals)
    review = await EvidenceReviewRepository(session).create(artifact_id=artifact.id, **decision.to_dict())
    await artifact_repo.update_status(artifact, "analyzed")
    await PlatformRepository(session).create_audit(
        event_type="artifact_analyzed",
        entity_type="artifact",
        entity_id=artifact.id,
        title="Artifact analyzed",
        description=f"{artifact.filename} was parsed into a deterministic evidence review.",
    )
    await PlatformRepository(session).create_audit(
        event_type="evidence_review_generated",
        entity_type="evidence_review",
        entity_id=review.id,
        title="Evidence review generated",
        description=f"Evidence strength: {review.evidence_strength}; readiness: {review.deployment_readiness}.",
    )
    return review


@app.get("/api/evidence-reviews/{review_id}", response_model=EvidenceReviewRead)
async def get_evidence_review(review_id: int, session: AsyncSession = Depends(get_session)):
    review = await EvidenceReviewRepository(session).get(review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Evidence review not found")
    return review


@app.post("/api/evidence-reviews/{review_id}/action-plan", response_model=list[ActionPlanRead])
async def create_action_plan(review_id: int, session: AsyncSession = Depends(get_session)):
    review = await EvidenceReviewRepository(session).get(review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Evidence review not found")

    decision = EvidenceReviewDecision(
        evidence_strength=review.evidence_strength,
        privacy_status=review.privacy_status,
        explainability_status=review.explainability_status,
        calibration_status=review.calibration_status,
        clinical_validation_status=review.clinical_validation_status,
        deployment_readiness=review.deployment_readiness,
        recommendation=review.recommendation,
        confidence=review.confidence,
    )
    rows = [task.to_dict() | {"review_id": review.id} for task in generate_action_plan(decision)]
    plans = await ActionPlanRepository(session).create_many(rows)
    await PlatformRepository(session).create_audit(
        event_type="action_plan_generated",
        entity_type="evidence_review",
        entity_id=review.id,
        title="Action plan generated",
        description=f"{len(plans)} deterministic action items were generated.",
    )
    return plans


@app.get("/api/action-plans/{review_id}", response_model=list[ActionPlanRead])
async def list_action_plans(review_id: int, session: AsyncSession = Depends(get_session)):
    return await ActionPlanRepository(session).list_for_review(review_id)


@app.get("/api/evidence-history", response_model=list[EvidenceHistoryItem])
async def list_evidence_history(session: AsyncSession = Depends(get_session)):
    return await EvidenceHistoryRepository(session).list()


@app.get("/api/workspaces", response_model=list[WorkspaceRead])
async def list_workspaces(session: AsyncSession = Depends(get_session)):
    return await PlatformRepository(session).list_workspaces()


@app.get("/api/workspaces/{slug}", response_model=WorkspaceRead)
async def get_workspace(slug: str, session: AsyncSession = Depends(get_session)):
    workspace = await PlatformRepository(session).get_workspace(slug)
    if workspace is None:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return workspace


@app.post("/api/workspaces", response_model=WorkspaceRead)
async def create_workspace(payload: WorkspaceCreate, session: AsyncSession = Depends(get_session)):
    return await PlatformRepository(session).create_workspace(**payload.model_dump())


@app.get("/api/models", response_model=list[HealthcareModelRead])
async def list_models(session: AsyncSession = Depends(get_session)):
    return await PlatformRepository(session).list_models()


@app.get("/api/models/{slug}", response_model=HealthcareModelRead)
async def get_model(slug: str, session: AsyncSession = Depends(get_session)):
    model = await PlatformRepository(session).get_model(slug)
    if model is None:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@app.post("/api/models", response_model=HealthcareModelRead)
async def create_model(payload: HealthcareModelCreate, session: AsyncSession = Depends(get_session)):
    data = payload.model_dump()
    workspace_slug = data.pop("workspace_slug")
    return await PlatformRepository(session).create_model(workspace_slug=workspace_slug, **data)


@app.get("/api/audit-events", response_model=list[AuditEventRead])
async def list_audit_events(session: AsyncSession = Depends(get_session)):
    return await PlatformRepository(session).list_audit()


@app.get("/api/mission-control/live-summary", response_model=MissionControlLiveSummary)
async def mission_control_live_summary(session: AsyncSession = Depends(get_session)):
    return await PlatformRepository(session).live_summary()
