from __future__ import annotations

from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import OverrideDecision
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import UserRole
from backend.app.repositories.clinical import ClinicalRepository
from backend.app.services.clinical_errors import ClinicalServiceError


class AlertsService:
    def __init__(self, repository: ClinicalRepository):
        self.repository = repository

    async def _doctor_and_alert(self, doctor_id: int, alert_id: int):
        doctor = await self.repository.get_user(doctor_id)
        if doctor is None:
            raise ClinicalServiceError(404, "Doctor not found")
        if doctor.role != UserRole.DOCTOR:
            raise ClinicalServiceError(403, "Prototype clinical workflow requires a doctor identity")
        alert = await self.repository.get_alert(alert_id)
        if alert is None:
            raise ClinicalServiceError(404, "Alert not found")
        prescription = await self.repository.get_prescription(alert.prescription_id)
        if prescription is None:
            raise ClinicalServiceError(404, "Prescription not found")
        if doctor.hospital_id != prescription.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        return doctor, prescription, alert

    async def list_alerts(self, doctor_id: int, prescription_id: int):
        doctor = await self.repository.get_user(doctor_id)
        if doctor is None:
            raise ClinicalServiceError(404, "Doctor not found")
        prescription = await self.repository.get_prescription(prescription_id)
        if prescription is None:
            raise ClinicalServiceError(404, "Prescription not found")
        if doctor.hospital_id != prescription.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        return await self.repository.list_alerts_for_prescription(prescription_id)

    async def acknowledge_alert(self, doctor_id: int, alert_id: int, note: str):
        _doctor, prescription, alert = await self._doctor_and_alert(doctor_id, alert_id)
        if prescription.status == PrescriptionStatus.FINALISED:
            raise ClinicalServiceError(409, "Finalised prescriptions cannot be changed")
        alert.status = AlertStatus.ACCEPTED
        alert.decision = note.strip() or "Doctor acknowledged prototype alert."
        await self.repository.commit()
        await self.repository.refresh(alert)
        await self.repository.refresh(prescription)
        return alert, prescription

    async def override_alert(
        self,
        doctor_id: int,
        alert_id: int,
        *,
        decision: OverrideDecision,
        reason_code: str,
        reason_text: str,
    ):
        doctor, prescription, alert = await self._doctor_and_alert(doctor_id, alert_id)
        if prescription.status == PrescriptionStatus.FINALISED:
            raise ClinicalServiceError(409, "Finalised prescriptions cannot be changed")
        if not reason_text.strip():
            raise ClinicalServiceError(422, "Override reason text is required")
        if not reason_code.strip():
            raise ClinicalServiceError(422, "Override reason code is required")
        await self.repository.create_override(
            alert_id=alert.id,
            doctor_id=doctor.id,
            decision=decision,
            reason_code=reason_code.strip(),
            reason_text=reason_text.strip(),
        )
        alert.status = AlertStatus.OVERRIDDEN
        alert.decision = decision.value
        prescription.status = PrescriptionStatus.OVERRIDDEN
        await self.repository.commit()
        await self.repository.refresh(alert)
        await self.repository.refresh(prescription)
        return alert, prescription
