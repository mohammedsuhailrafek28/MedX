from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.db import Base
from backend.app.db import get_session_factory
from backend.app.main import app
from backend.app.models.clinical import Hospital
from backend.app.models.clinical import Medication
from backend.app.models.clinical import Patient
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole
from scripts.seed_medx_clinical_demo import seed as seed_clinical_demo


async def _seed_cross_hospital_records():
    session_factory = get_session_factory()
    async with session_factory() as session:
        hospital = Hospital(name="Remote Sandbox", code="MEDX-DEL-002", region="Delhi", formulary_profile={"prototype": True})
        session.add(hospital)
        await session.flush()
        doctor = User(
            hospital_id=hospital.id,
            name="Dr. Remote User",
            email="remote.doctor@medx-demo.local",
            role=UserRole.DOCTOR,
        )
        patient = Patient(
            hospital_id=hospital.id,
            medical_record_number="MRN-REMOTE-2001",
            name="Remote Patient",
            age=52,
            sex="F",
            diagnoses=["Hypertension"],
            allergies=[],
            relevant_labs=[],
            active_medications=[],
        )
        session.add_all([doctor, patient])
        await session.commit()
        return {
            "remote_hospital_id": hospital.id,
            "remote_doctor_id": doctor.id,
            "remote_patient_id": patient.id,
        }


async def _resolve_seeded_ids():
    session_factory = get_session_factory()
    async with session_factory() as session:
        doctor = await session.scalar(select(User).where(User.email == "anika.rao@medx-demo.local"))
        pharmacist = await session.scalar(select(User).where(User.email == "priya.menon@medx-demo.local"))
        federation_admin = await session.scalar(select(User).where(User.email == "federation.admin@medx-demo.local"))
        meera = await session.scalar(select(Patient).where(Patient.medical_record_number == "MRN-MEDX-1001"))
        arjun = await session.scalar(select(Patient).where(Patient.medical_record_number == "MRN-MEDX-1002"))
        medications = {
            medication.generic_name.lower(): medication.id
            for medication in (await session.scalars(select(Medication))).all()
        }
        return {
            "doctor_id": doctor.id if doctor else 0,
            "pharmacist_id": pharmacist.id if pharmacist else 0,
            "federation_admin_id": federation_admin.id if federation_admin else 0,
            "meera_id": meera.id if meera else 0,
            "arjun_id": arjun.id if arjun else 0,
            "warfarin_id": medications["warfarin"],
            "ibuprofen_id": medications["ibuprofen"],
            "paracetamol_id": medications["paracetamol"],
            "amoxicillin_id": medications["amoxicillin"],
        }


@pytest.fixture
def clinical_env(tmp_path, monkeypatch):
    db_path = tmp_path / "clinical-workflow.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_path.as_posix()}")
    get_session_factory.cache_clear()

    async def initialize():
        engine = create_async_engine(f"sqlite+aiosqlite:///{db_path.as_posix()}")
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        await engine.dispose()
        await seed_clinical_demo()
        cross_hospital = await _seed_cross_hospital_records()
        return {**(await _resolve_seeded_ids()), **cross_hospital}

    data = asyncio.run(initialize())
    yield data
    get_session_factory.cache_clear()


@pytest.fixture
def clinical_client(clinical_env):
    with TestClient(app) as client:
        yield client, clinical_env
