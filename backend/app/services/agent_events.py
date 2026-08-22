from __future__ import annotations

from backend.app.models.clinical import UserRole
from backend.app.repositories.clinical import ClinicalRepository
from backend.app.services.clinical_errors import ClinicalServiceError


class AgentEventsService:
    def __init__(self, repository: ClinicalRepository):
        self.repository = repository

    async def _doctor(self, doctor_id: int):
        doctor = await self.repository.get_user(doctor_id)
        if doctor is None:
            raise ClinicalServiceError(404, "Doctor not found")
        if doctor.role != UserRole.DOCTOR:
            raise ClinicalServiceError(403, "Prototype clinical workflow requires a doctor identity")
        return doctor

    async def list_events(
        self,
        doctor_id: int,
        *,
        prescription_id: int | None = None,
        correlation_id: str | None = None,
        run_id: str | None = None,
        agent_name: str | None = None,
        execution_status: str | None = None,
    ):
        doctor = await self._doctor(doctor_id)
        if prescription_id is not None:
            prescription = await self.repository.get_prescription(prescription_id)
            if prescription is None:
                raise ClinicalServiceError(404, "Prescription not found")
            if prescription.hospital_id != doctor.hospital_id:
                raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        events = await self.repository.list_agent_events(
            prescription_id=prescription_id,
            correlation_id=correlation_id,
            run_id=run_id,
            agent_name=agent_name,
            execution_status=execution_status,
        )
        if prescription_id is None:
            events = [event for event in events if event.hospital_id == doctor.hospital_id]
        return events

    async def get_run(self, doctor_id: int, run_id: str):
        doctor = await self._doctor(doctor_id)
        events = await self.repository.get_run_events(run_id)
        if not events:
            raise ClinicalServiceError(404, "Agent run not found")
        if any(event.hospital_id != doctor.hospital_id for event in events):
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        prescription_id = next((event.prescription_id for event in events if event.prescription_id is not None), None)
        alerts = []
        if prescription_id is not None:
            prescription = await self.repository.get_prescription(prescription_id)
            if prescription is not None:
                alerts = await self.repository.list_current_alerts_for_run(prescription_id, run_id)
        return events, prescription_id, alerts
