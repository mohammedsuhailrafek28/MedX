from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.db import get_session
from backend.app.repositories.clinical import ClinicalRepository
from backend.app.schemas.clinical import AgentEventRead
from backend.app.schemas.clinical import AgentRunDetail
from backend.app.schemas.clinical import AgentRunSummary
from backend.app.schemas.clinical import AlertAcknowledgeRequest
from backend.app.schemas.clinical import AlertActionResponse
from backend.app.schemas.clinical import AlertOverrideRequest
from backend.app.schemas.clinical import ClinicalAlertRead
from backend.app.schemas.clinical import CounterfactualMedicationRead
from backend.app.schemas.clinical import ErrorResponse
from backend.app.schemas.clinical import FinalisePrescriptionRequest
from backend.app.schemas.clinical import MedicationSummaryRead
from backend.app.schemas.clinical import LocalLearningEvidenceRead
from backend.app.schemas.clinical import DashboardRead
from backend.app.schemas.clinical import AuditTimelineRead
from backend.app.schemas.clinical import NearMissCreate
from backend.app.schemas.clinical import NearMissRead
from backend.app.schemas.clinical import PatientSummaryRead
from backend.app.schemas.clinical import PatientDetailRead
from backend.app.schemas.clinical import PharmacyPrototypeContextRead
from backend.app.schemas.clinical import PharmacistInterventionCreate
from backend.app.schemas.clinical import PharmacistInterventionRead
from backend.app.schemas.clinical import PharmacyReviewActionResponse
from backend.app.schemas.clinical import PharmacyActionRequest
from backend.app.schemas.clinical import PharmacyHoldRequest
from backend.app.schemas.clinical import PharmacyModificationRequest
from backend.app.schemas.clinical import PharmacyQueueResponse
from backend.app.schemas.clinical import PharmacyReviewDetailRead
from backend.app.schemas.clinical import PrescriptionCreateRequest
from backend.app.schemas.clinical import PrescriptionItemPatchRequest
from backend.app.schemas.clinical import PrescriptionItemRead
from backend.app.schemas.clinical import PrescriptionItemUpsertRequest
from backend.app.schemas.clinical import PrescriptionRead
from backend.app.schemas.clinical import PrescriptionReviewRequest
from backend.app.schemas.clinical import PrototypeContextRead
from backend.app.schemas.clinical import PrototypeAccessRead
from backend.app.schemas.clinical import PrototypeEvidenceResponse
from backend.app.schemas.clinical import PrototypeRenalEvidenceRequest
from backend.app.services.agent_events import AgentEventsService
from backend.app.services.alerts import AlertsService
from backend.app.services.clinical_errors import ClinicalServiceError
from backend.app.services.pharmacy import PharmacyService
from backend.app.services.patients import PatientsService
from backend.app.services.prescriptions import PrescriptionsService

router = APIRouter(prefix="/api/v1/clinical", tags=["clinical"])


def require_doctor_id(x_doctor_id: int | None = Header(default=None, alias="X-Doctor-Id")) -> int:
    if x_doctor_id is None:
        raise HTTPException(status_code=400, detail="X-Doctor-Id header is required for the Stage 1 prototype")
    return x_doctor_id


def require_pharmacist_id(x_pharmacist_id: int | None = Header(default=None, alias="X-Pharmacist-Id")) -> int:
    if x_pharmacist_id is None:
        raise HTTPException(status_code=400, detail="X-Pharmacist-Id header is required for the Stage 3 prototype")
    return x_pharmacist_id


def clinical_repository(session: AsyncSession = Depends(get_session)) -> ClinicalRepository:
    return ClinicalRepository(session)


def handle_clinical_error(exc: ClinicalServiceError) -> HTTPException:
    return HTTPException(status_code=exc.status_code, detail=exc.detail)


@router.get("/patients", response_model=list[PatientSummaryRead], responses={400: {"model": ErrorResponse}})
async def list_patients(
    doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PatientsService(repository).list_patients(doctor_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/prototype-context", response_model=PrototypeContextRead)
async def prototype_context(
    email: str | None = Query(default=None), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PatientsService(repository).resolve_prototype_context(email=email)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/pharmacy/prototype-context", response_model=PharmacyPrototypeContextRead)
async def pharmacy_prototype_context(
    email: str | None = Query(default=None), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PatientsService(repository).resolve_prototype_pharmacy_context(email=email)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/prototype-access", response_model=PrototypeAccessRead)
async def prototype_access(repository: ClinicalRepository = Depends(clinical_repository)):
    try:
        return await PatientsService(repository).prototype_access()
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/dashboard", response_model=DashboardRead)
async def clinical_dashboard(
    doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PatientsService(repository).get_dashboard(doctor_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/patients/{patient_id}", response_model=PatientDetailRead, responses={404: {"model": ErrorResponse}})
async def get_patient(
    patient_id: int, doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PatientsService(repository).get_patient_detail(doctor_id, patient_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/patients/{patient_id}/prototype-evidence/renal", response_model=PrototypeEvidenceResponse)
async def add_prototype_renal_evidence(
    patient_id: int,
    payload: PrototypeRenalEvidenceRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await PatientsService(repository).add_prototype_renal_evidence(
            doctor_id,
            patient_id,
            value=payload.value,
            collected_at=payload.collected_at,
            note=payload.note,
            recent=payload.recent,
        )
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/medications", response_model=list[MedicationSummaryRead])
async def list_medications(
    doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PatientsService(repository).list_medications(doctor_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/prescriptions", response_model=PrescriptionRead, responses={404: {"model": ErrorResponse}})
async def create_prescription(
    payload: PrescriptionCreateRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await PrescriptionsService(repository).create_prescription(doctor_id, payload.patient_id, payload.clinical_notes)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/prescriptions/{prescription_id}", response_model=PrescriptionRead)
async def get_prescription(
    prescription_id: int, doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PrescriptionsService(repository).get_prescription(doctor_id, prescription_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/prescriptions/{prescription_id}/items", response_model=PrescriptionItemRead)
async def add_prescription_item(
    prescription_id: int,
    payload: PrescriptionItemUpsertRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await PrescriptionsService(repository).add_item(doctor_id, prescription_id, payload.model_dump())
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.patch("/prescriptions/{prescription_id}/items/{item_id}", response_model=PrescriptionItemRead)
async def patch_prescription_item(
    prescription_id: int,
    item_id: int,
    payload: PrescriptionItemPatchRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await PrescriptionsService(repository).update_item(
            doctor_id, prescription_id, item_id, payload.model_dump(exclude_none=True)
        )
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.delete("/prescriptions/{prescription_id}/items/{item_id}", status_code=204, response_class=Response)
async def delete_prescription_item(
    prescription_id: int,
    item_id: int,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        await PrescriptionsService(repository).delete_item(doctor_id, prescription_id, item_id)
        return Response(status_code=204)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/prescriptions/{prescription_id}/review", response_model=AgentRunSummary)
async def review_prescription(
    prescription_id: int,
    payload: PrescriptionReviewRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await PrescriptionsService(repository).review(doctor_id, prescription_id, force_refresh=payload.force_refresh)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/prescriptions/{prescription_id}/counterfactuals", response_model=list[CounterfactualMedicationRead])
async def prescription_counterfactuals(
    prescription_id: int, doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PrescriptionsService(repository).counterfactuals(doctor_id, prescription_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/prescriptions/{prescription_id}/finalise", response_model=PrescriptionRead)
async def finalise_prescription(
    prescription_id: int,
    payload: FinalisePrescriptionRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    _ = payload
    try:
        return await PrescriptionsService(repository).finalise(doctor_id, prescription_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/prescriptions/{prescription_id}/alerts", response_model=list[ClinicalAlertRead])
async def list_prescription_alerts(
    prescription_id: int, doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await AlertsService(repository).list_alerts(doctor_id, prescription_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/alerts/{alert_id}/acknowledge", response_model=AlertActionResponse)
async def acknowledge_alert(
    alert_id: int,
    payload: AlertAcknowledgeRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        alert, prescription = await AlertsService(repository).acknowledge_alert(doctor_id, alert_id, payload.note)
        return {"alert": alert, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/alerts/{alert_id}/override", response_model=AlertActionResponse)
async def override_alert(
    alert_id: int,
    payload: AlertOverrideRequest,
    doctor_id: int = Depends(require_doctor_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        alert, prescription = await AlertsService(repository).override_alert(
            doctor_id,
            alert_id,
            decision=payload.decision,
            reason_code=payload.reason_code,
            reason_text=payload.reason_text,
        )
        return {"alert": alert, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/agent-events", response_model=list[AgentEventRead])
async def list_agent_events(
    doctor_id: int = Depends(require_doctor_id),
    prescription_id: int | None = Query(default=None),
    correlation_id: str | None = Query(default=None),
    run_id: str | None = Query(default=None),
    agent_name: str | None = Query(default=None),
    execution_status: str | None = Query(default=None),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await AgentEventsService(repository).list_events(
            doctor_id,
            prescription_id=prescription_id,
            correlation_id=correlation_id,
            run_id=run_id,
            agent_name=agent_name,
            execution_status=execution_status,
        )
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/agent-runs/{run_id}", response_model=AgentRunDetail)
async def get_agent_run(
    run_id: str, doctor_id: int = Depends(require_doctor_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        events, prescription_id, alerts = await AgentEventsService(repository).get_run(doctor_id, run_id)
        return {
            "run_id": run_id,
            "correlation_id": events[0].correlation_id,
            "prescription_id": prescription_id or 0,
            "events": events,
            "alerts": alerts,
            "prototype_label": "Simulated prototype trace. Not for clinical use.",
        }
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/pharmacy/queue", response_model=PharmacyQueueResponse)
async def pharmacy_queue(
    pharmacist_id: int = Depends(require_pharmacist_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PharmacyService(repository).list_queue(pharmacist_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/pharmacy/reviews/{review_id}", response_model=PharmacyReviewDetailRead)
async def pharmacy_review_detail(
    review_id: int, pharmacist_id: int = Depends(require_pharmacist_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PharmacyService(repository).get_review_detail(pharmacist_id, review_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/start", response_model=PharmacyReviewActionResponse)
async def start_pharmacy_review(
    review_id: int, pharmacist_id: int = Depends(require_pharmacist_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        review, prescription = await PharmacyService(repository).start_review(pharmacist_id, review_id)
        return {"review": review, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/approve", response_model=PharmacyReviewActionResponse)
async def approve_pharmacy_review(
    review_id: int,
    payload: PharmacyActionRequest,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        review, prescription = await PharmacyService(repository).approve(
            pharmacist_id,
            review_id,
            notes=payload.notes,
            acknowledgement_reason=payload.acknowledgement_reason,
        )
        return {"review": review, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/hold", response_model=PharmacyReviewActionResponse)
async def hold_pharmacy_review(
    review_id: int,
    payload: PharmacyHoldRequest,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        review, prescription = await PharmacyService(repository).hold(
            pharmacist_id,
            review_id,
            reason=payload.reason,
            notes=payload.notes,
            alert_id=payload.alert_id,
        )
        return {"review": review, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/request-modification", response_model=PharmacyReviewActionResponse)
async def request_pharmacy_modification(
    review_id: int,
    payload: PharmacyModificationRequest,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        review, prescription = await PharmacyService(repository).request_modification(
            pharmacist_id,
            review_id,
            reason_code=payload.reason_code,
            requested_change=payload.requested_change,
            notes=payload.notes,
            alert_id=payload.alert_id,
            intervention_id=payload.intervention_id,
        )
        return {"review": review, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/interventions", response_model=PharmacistInterventionRead)
async def create_pharmacist_intervention(
    review_id: int,
    payload: PharmacistInterventionCreate,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        intervention, _evidence = await PharmacyService(repository).record_intervention(
            pharmacist_id, review_id, payload.model_dump(exclude={"idempotency_key"})
        )
        return intervention
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/near-misses", response_model=NearMissRead)
async def create_near_miss(
    review_id: int,
    payload: NearMissCreate,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        near_miss, _evidence = await PharmacyService(repository).record_near_miss(
            pharmacist_id, review_id, payload.model_dump(exclude={"idempotency_key"})
        )
        return near_miss
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/ready-to-dispense", response_model=PharmacyReviewActionResponse)
async def ready_to_dispense(
    review_id: int,
    payload: PharmacyActionRequest,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        review, prescription = await PharmacyService(repository).ready_to_dispense(
            pharmacist_id,
            review_id,
            notes=payload.notes,
            acknowledgement_reason=payload.acknowledgement_reason,
        )
        return {"review": review, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.post("/pharmacy/reviews/{review_id}/dispense", response_model=PharmacyReviewActionResponse)
async def dispense_review(
    review_id: int,
    payload: PharmacyActionRequest,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        review, prescription = await PharmacyService(repository).dispense(
            pharmacist_id,
            review_id,
            notes=payload.notes,
            acknowledgement_reason=payload.acknowledgement_reason,
        )
        return {"review": review, "prescription": prescription}
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/prescriptions/{prescription_id}/audit-timeline", response_model=AuditTimelineRead)
async def audit_timeline(
    prescription_id: int,
    pharmacist_id: int = Depends(require_pharmacist_id),
    repository: ClinicalRepository = Depends(clinical_repository),
):
    try:
        return await PharmacyService(repository).audit_timeline(pharmacist_id, prescription_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc


@router.get("/learning/local-evidence", response_model=list[LocalLearningEvidenceRead])
async def list_local_learning_evidence(
    pharmacist_id: int = Depends(require_pharmacist_id), repository: ClinicalRepository = Depends(clinical_repository)
):
    try:
        return await PharmacyService(repository).list_local_evidence(pharmacist_id)
    except ClinicalServiceError as exc:
        raise handle_clinical_error(exc) from exc
