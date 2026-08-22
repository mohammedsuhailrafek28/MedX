from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db import get_session
from backend.app.repositories.sentinel import SentinelRepository
from backend.app.schemas.clinical import ErrorResponse
from backend.app.schemas.sentinel import HospitalTrustStateRead
from backend.app.schemas.sentinel import SentinelComparisonProofRead
from backend.app.schemas.sentinel import SentinelClientAssessmentRead
from backend.app.schemas.sentinel import SentinelCompareRequest
from backend.app.schemas.sentinel import SentinelCompareResponse
from backend.app.schemas.sentinel import SentinelEventRead
from backend.app.schemas.sentinel import SentinelPrototypeContextRead
from backend.app.schemas.sentinel import SentinelReplayResponse
from backend.app.schemas.sentinel import SentinelRunDetailRead
from backend.app.schemas.sentinel import SentinelRunRead
from backend.app.schemas.sentinel import SentinelSiteAssessmentRead
from backend.app.services.clinical_errors import ClinicalServiceError
from backend.app.services.sentinel import SentinelService

router = APIRouter(prefix="/api/v1/sentinel", tags=["sentinel"])


def require_federation_admin_id(
    x_federation_admin_id: int | None = Header(default=None, alias="X-Federation-Admin-Id"),
) -> int:
    if x_federation_admin_id is None:
        raise HTTPException(status_code=400, detail="X-Federation-Admin-Id header is required for the Sentinel prototype")
    return x_federation_admin_id


def sentinel_repository(session: AsyncSession = Depends(get_session)) -> SentinelRepository:
    return SentinelRepository(session)


def handle_sentinel_error(exc: ClinicalServiceError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=exc.detail)


@router.get("/prototype-context", response_model=SentinelPrototypeContextRead)
async def prototype_context(repository: SentinelRepository = Depends(sentinel_repository)):
    try:
        return await SentinelService(repository).prototype_context()
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/runs", response_model=list[SentinelRunRead])
async def list_runs(admin_id: int = Depends(require_federation_admin_id), repository: SentinelRepository = Depends(sentinel_repository)):
    try:
        return await SentinelService(repository).list_runs(admin_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/proofs", response_model=list[SentinelComparisonProofRead])
async def list_proofs(admin_id: int = Depends(require_federation_admin_id), repository: SentinelRepository = Depends(sentinel_repository)):
    try:
        return await SentinelService(repository).list_comparison_proofs(admin_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/proofs/{proof_id}/replay", response_model=SentinelReplayResponse)
async def replay_proof(
    proof_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: SentinelRepository = Depends(sentinel_repository),
):
    try:
        return await SentinelService(repository).replay_proof(admin_id, proof_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/runs/{run_id}", response_model=SentinelRunDetailRead)
async def get_run(run_id: int, admin_id: int = Depends(require_federation_admin_id), repository: SentinelRepository = Depends(sentinel_repository)):
    try:
        return await SentinelService(repository).get_run(admin_id, run_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/runs/{run_id}/events", response_model=list[SentinelEventRead])
async def list_events(run_id: int, admin_id: int = Depends(require_federation_admin_id), repository: SentinelRepository = Depends(sentinel_repository)):
    try:
        return await SentinelService(repository).list_events(admin_id, run_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/runs/{run_id}/client-assessments", response_model=list[SentinelClientAssessmentRead])
async def list_client_assessments(
    run_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: SentinelRepository = Depends(sentinel_repository),
):
    try:
        return await SentinelService(repository).list_client_assessments(admin_id, run_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/runs/{run_id}/site-assessments", response_model=list[SentinelSiteAssessmentRead])
async def list_site_assessments(
    run_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: SentinelRepository = Depends(sentinel_repository),
):
    try:
        return await SentinelService(repository).list_site_assessments(admin_id, run_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/hospitals/trust", response_model=list[HospitalTrustStateRead])
async def list_trust_states(
    admin_id: int = Depends(require_federation_admin_id), repository: SentinelRepository = Depends(sentinel_repository)
):
    try:
        return await SentinelService(repository).list_trust_states(admin_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.get("/hospitals/{hospital_id}/trust", response_model=HospitalTrustStateRead)
async def get_trust_state(
    hospital_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: SentinelRepository = Depends(sentinel_repository),
):
    try:
        return await SentinelService(repository).get_trust_state(admin_id, hospital_id)
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc


@router.post("/experiments/compare", response_model=SentinelCompareResponse, responses={400: {"model": ErrorResponse}})
async def compare(
    payload: SentinelCompareRequest,
    admin_id: int = Depends(require_federation_admin_id),
    repository: SentinelRepository = Depends(sentinel_repository),
):
    try:
        return await SentinelService(repository).compare(
            admin_id,
            scenario=payload.scenario,
            rounds=payload.rounds,
            seed=payload.seed,
            name=payload.name,
        )
    except ClinicalServiceError as exc:
        raise handle_sentinel_error(exc) from exc
