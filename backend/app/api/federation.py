from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db import get_session
from backend.app.repositories.federation import FederationRepository
from backend.app.schemas.clinical import ErrorResponse
from backend.app.schemas.federation import FederationClientResultRead
from backend.app.schemas.federation import FederationEventRead
from backend.app.schemas.federation import FederationExperimentCreateRequest
from backend.app.schemas.federation import FederationExperimentRead
from backend.app.schemas.federation import FederationExperimentRunRequest
from backend.app.schemas.federation import FederationInferenceRequest
from backend.app.schemas.federation import FederationInferenceResponse
from backend.app.schemas.federation import EvidenceLineageRead
from backend.app.schemas.federation import FederationModelVersionRead
from backend.app.schemas.federation import FederationPrototypeContextRead
from backend.app.schemas.federation import FederationRoundRead
from backend.app.schemas.federation import FederationRunResponse
from backend.app.services.clinical_errors import ClinicalServiceError
from backend.app.services.federation import FederationService

router = APIRouter(prefix="/api/v1/federation", tags=["federation"])


def require_federation_admin_id(
    x_federation_admin_id: int | None = Header(default=None, alias="X-Federation-Admin-Id"),
) -> int:
    if x_federation_admin_id is None:
        raise HTTPException(status_code=400, detail="X-Federation-Admin-Id header is required for the Stage 4 prototype")
    return x_federation_admin_id


def require_doctor_id(x_doctor_id: int | None = Header(default=None, alias="X-Doctor-Id")) -> int:
    if x_doctor_id is None:
        raise HTTPException(status_code=400, detail="X-Doctor-Id header is required for hospital-local prototype inference")
    return x_doctor_id


def federation_repository(session: AsyncSession = Depends(get_session)) -> FederationRepository:
    return FederationRepository(session)


def handle_federation_error(exc: ClinicalServiceError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=exc.detail)


@router.get("/prototype-context", response_model=FederationPrototypeContextRead)
async def prototype_context(repository: FederationRepository = Depends(federation_repository)):
    try:
        return await FederationService(repository).prototype_context()
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.post("/experiments", response_model=FederationExperimentRead, responses={400: {"model": ErrorResponse}})
async def create_experiment(
    payload: FederationExperimentCreateRequest,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).create_experiment(
            admin_id,
            name=payload.name,
            scenario=payload.scenario,
            configured_rounds=payload.configured_rounds,
            deterministic_seed=payload.deterministic_seed,
        )
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.post("/experiments/{experiment_id}/run", response_model=FederationRunResponse)
async def run_experiment(
    experiment_id: int,
    payload: FederationExperimentRunRequest,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).run_experiment(
            admin_id,
            experiment_id,
            rounds=payload.rounds,
            sentinel_enabled=payload.sentinel_enabled,
        )
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/experiments", response_model=list[FederationExperimentRead])
async def list_experiments(
    admin_id: int = Depends(require_federation_admin_id), repository: FederationRepository = Depends(federation_repository)
):
    try:
        return await FederationService(repository).list_experiments(admin_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/experiments/{experiment_id}", response_model=FederationExperimentRead)
async def get_experiment(
    experiment_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).get_experiment(admin_id, experiment_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/experiments/{experiment_id}/detail", response_model=FederationRunResponse)
async def get_experiment_detail(
    experiment_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).get_experiment_detail(admin_id, experiment_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/experiments/{experiment_id}/rounds", response_model=list[FederationRoundRead])
async def list_rounds(
    experiment_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).list_rounds(admin_id, experiment_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/experiments/{experiment_id}/clients", response_model=list[FederationClientResultRead])
async def list_clients(
    experiment_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).list_clients(admin_id, experiment_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/experiments/{experiment_id}/events", response_model=list[FederationEventRead])
async def list_events(
    experiment_id: int,
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).list_events(admin_id, experiment_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/model-versions", response_model=list[FederationModelVersionRead])
async def list_model_versions(
    admin_id: int = Depends(require_federation_admin_id), repository: FederationRepository = Depends(federation_repository)
):
    try:
        return await FederationService(repository).list_model_versions(admin_id)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.get("/evidence-lineage", response_model=list[EvidenceLineageRead])
async def list_evidence_lineage(
    hospital_code: str | None = Query(default=None),
    admin_id: int = Depends(require_federation_admin_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).list_evidence_lineage(admin_id, hospital_code=hospital_code)
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc


@router.post("/local-inference", response_model=FederationInferenceResponse)
async def local_inference(
    payload: FederationInferenceRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: FederationRepository = Depends(federation_repository),
):
    try:
        return await FederationService(repository).infer_prescription(
            doctor_id,
            prescription_id=payload.prescription_id,
            model_version_id=payload.model_version_id,
        )
    except ClinicalServiceError as exc:
        raise handle_federation_error(exc) from exc
