from __future__ import annotations

from datetime import UTC
from datetime import datetime

from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import UserRole
from backend.app.repositories.clinical import ClinicalRepository
from backend.app.repositories.federation import FederationRepository
from backend.app.repositories.platform_repository import PlatformRepository
from backend.app.services.clinical_errors import ClinicalServiceError


class PatientsService:
    def __init__(self, repository: ClinicalRepository):
        self.repository = repository

    async def _doctor(self, doctor_id: int):
        doctor = await self.repository.get_user(doctor_id)
        if doctor is None:
            raise ClinicalServiceError(404, "Doctor not found")
        if doctor.role != UserRole.DOCTOR:
            raise ClinicalServiceError(403, "Prototype clinical workflow requires a doctor identity")
        return doctor

    async def list_patients(self, doctor_id: int):
        doctor = await self._doctor(doctor_id)
        return await self.repository.list_patients_for_hospital(doctor.hospital_id)

    async def get_patient(self, doctor_id: int, patient_id: int):
        doctor = await self._doctor(doctor_id)
        patient = await self.repository.get_patient(patient_id)
        if patient is None:
            raise ClinicalServiceError(404, "Patient not found")
        if patient.hospital_id != doctor.hospital_id:
            raise ClinicalServiceError(403, "Cross-hospital access is not allowed in this prototype")
        return patient

    async def list_medications(self, doctor_id: int):
        await self._doctor(doctor_id)
        return await self.repository.list_medications()

    async def resolve_prototype_context(self, *, email: str | None = None):
        if email:
            doctor = await self.repository.get_doctor_by_email(email)
            if doctor is None:
                raise ClinicalServiceError(404, "Prototype doctor not found")
            doctors = [doctor]
        else:
            doctors = await self.repository.list_doctors()
        return {
            "doctor_header_name": "X-Doctor-Id",
            "recommended_doctor_id_env_var": "NEXT_PUBLIC_MEDX_DOCTOR_ID",
            "doctors": doctors,
        }

    async def resolve_prototype_pharmacy_context(self, *, email: str | None = None):
        if email:
            pharmacist = await self.repository.get_pharmacist_by_email(email)
            if pharmacist is None:
                raise ClinicalServiceError(404, "Prototype pharmacist not found")
            pharmacists = [pharmacist]
        else:
            pharmacists = await self.repository.list_pharmacists()
        return {
            "pharmacist_header_name": "X-Pharmacist-Id",
            "recommended_pharmacist_id_env_var": "NEXT_PUBLIC_MEDX_PHARMACIST_ID",
            "pharmacists": pharmacists,
        }

    async def prototype_access(self):
        hospitals = await self.repository.list_hospitals()
        return {
            "hospitals": [
                {
                    "id": hospital.id,
                    "name": hospital.name,
                    "code": hospital.code,
                    "region": hospital.region,
                    "users": sorted(
                        [
                            {
                                "id": user.id,
                                "name": user.name,
                                "email": user.email,
                                "role": user.role,
                            }
                            for user in hospital.users
                            if user.role in {UserRole.DOCTOR, UserRole.PHARMACIST, UserRole.HOSPITAL_ADMIN, UserRole.FEDERATION_ADMIN}
                        ],
                        key=lambda row: (str(row["role"]), str(row["name"])),
                    ),
                }
                for hospital in hospitals
            ],
        }

    async def get_dashboard(self, doctor_id: int):
        doctor = await self._doctor(doctor_id)
        patients = await self.repository.list_patients_for_hospital(doctor.hospital_id)
        prescriptions = await self.repository.list_recent_prescriptions_for_hospital(doctor.hospital_id, limit=8)
        alerts = await self.repository.list_high_risk_alerts_for_hospital(doctor.hospital_id, limit=8)
        latest_model = await FederationRepository(self.repository.session).get_latest_model_version()
        return {
            "doctor": doctor,
            "patient_queue": patients,
            "recent_prescriptions": [
                {
                    "id": prescription.id,
                    "patient_name": prescription.patient.name,
                    "status": prescription.status,
                    "created_at": prescription.created_at,
                    "blocking_alert_count": sum(
                        1
                        for alert in prescription.alerts
                        if alert.is_blocking and alert.status not in {AlertStatus.RESOLVED, AlertStatus.OVERRIDDEN}
                    ),
                }
                for prescription in prescriptions
            ],
            "high_risk_alerts": [
                {
                    "id": alert.id,
                    "prescription_id": alert.prescription_id,
                    "title": alert.title,
                    "severity": alert.severity,
                    "status": alert.status,
                }
                for alert in alerts
            ],
            "near_miss_placeholder_metric": "Simulated near-miss feed pending future phase.",
            "federation_model_version_placeholder": latest_model.model_hash[:12] if latest_model is not None else "no_federated_model_yet",
        }

    async def get_patient_detail(self, doctor_id: int, patient_id: int):
        patient = await self.get_patient(doctor_id, patient_id)
        prescriptions = await self.repository.list_prescriptions_for_patient(patient.id)
        return {
            "id": patient.id,
            "hospital_id": patient.hospital_id,
            "medical_record_number": patient.medical_record_number,
            "name": patient.name,
            "age": patient.age,
            "sex": patient.sex,
            "diagnoses": patient.diagnoses,
            "allergies": patient.allergies,
            "relevant_labs": patient.relevant_labs,
            "active_medications": patient.active_medications,
            "created_at": patient.created_at,
            "hospital": patient.hospital,
            "existing_prescriptions": [
                {
                    "id": prescription.id,
                    "status": prescription.status,
                    "clinical_notes": prescription.clinical_notes,
                    "created_at": prescription.created_at,
                    "finalised_at": prescription.finalised_at,
                    "last_review_run_id": prescription.last_review_run_id,
                    "blocking_alert_count": sum(
                        1
                        for alert in prescription.alerts
                        if alert.is_blocking and alert.status not in {AlertStatus.RESOLVED, AlertStatus.OVERRIDDEN}
                    ),
                    "item_summary": [item.medication.generic_name for item in prescription.items],
                }
                for prescription in prescriptions
            ],
        }

    async def add_prototype_renal_evidence(
        self,
        doctor_id: int,
        patient_id: int,
        *,
        value: str,
        collected_at: datetime,
        note: str,
        recent: bool,
    ):
        doctor = await self._doctor(doctor_id)
        patient = await self.get_patient(doctor_id, patient_id)
        renal_entry = {
            "name": "eGFR",
            "value": value,
            "collected_at": collected_at.astimezone(UTC).isoformat(),
            "recorded_by_doctor_id": doctor.id,
            "recorded_at": datetime.now(UTC).isoformat(),
            "note": note,
            "recent": recent,
            "prototype": True,
            "label": "Prototype renal evidence update",
        }
        patient.relevant_labs = [lab for lab in patient.relevant_labs if str(lab.get("name", "")).lower() != "egfr"] + [renal_entry]
        prescriptions = await self.repository.list_prescriptions_for_patient(patient.id)
        invalidated_ids = [
            prescription.id for prescription in prescriptions if prescription.status != PrescriptionStatus.FINALISED
        ]
        await self.repository.invalidate_patient_reviews(patient.id)
        await PlatformRepository(self.repository.session).create_audit(
            event_type="clinical_patient_evidence_recorded",
            entity_type="patient",
            entity_id=patient.id,
            title="Prototype patient evidence recorded",
            description=f"Prototype renal evidence was recorded by doctor {doctor.id}.",
        )
        await self.repository.commit()
        return {
            "patient": await self.get_patient_detail(doctor_id, patient_id),
            "invalidated_prescription_ids": invalidated_ids,
        }
