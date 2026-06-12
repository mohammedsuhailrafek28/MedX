import asyncio
import sys

from fastapi import Depends, FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from backend.app.db import get_session
from backend.app.repositories.action_plan_repository import ActionPlanRepository
from backend.app.repositories.artifact_repository import ArtifactRepository
from backend.app.repositories.history_repository import EvidenceHistoryRepository
from backend.app.repositories.review_repository import EvidenceReviewRepository
from backend.app.schemas.action_plan import ActionPlanRead
from backend.app.schemas.artifact import ArtifactRead
from backend.app.schemas.evidence_history import EvidenceHistoryItem
from backend.app.schemas.evidence_review import EvidenceReviewRead
from backend.app.services.action_planner import generate_action_plan
from backend.app.services.artifact_parser import parse_artifact_text
from backend.app.services.evidence_analyzer import EvidenceReviewDecision, analyze_evidence
from backend.app.services.storage import StorageValidationError, read_text_artifact, store_upload

app = FastAPI(title="MedX Evidence Platform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "medx-evidence-platform"}


@app.post("/api/artifacts/upload", response_model=ArtifactRead)
async def upload_artifact(file: UploadFile, session: AsyncSession = Depends(get_session)):
    try:
        stored = await store_upload(file)
    except (StorageValidationError, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    artifact = await ArtifactRepository(session).create(source="upload", status="uploaded", **stored)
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

    content = read_text_artifact(artifact.file_path)
    signals = parse_artifact_text(content, artifact.filename)
    decision = analyze_evidence(signals)
    review = await EvidenceReviewRepository(session).create(artifact_id=artifact.id, **decision.to_dict())
    await artifact_repo.update_status(artifact, "analyzed")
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
    return await ActionPlanRepository(session).create_many(rows)


@app.get("/api/action-plans/{review_id}", response_model=list[ActionPlanRead])
async def list_action_plans(review_id: int, session: AsyncSession = Depends(get_session)):
    return await ActionPlanRepository(session).list_for_review(review_id)


@app.get("/api/evidence-history", response_model=list[EvidenceHistoryItem])
async def list_evidence_history(session: AsyncSession = Depends(get_session)):
    return await EvidenceHistoryRepository(session).list()
