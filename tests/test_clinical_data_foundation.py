from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy import event
from sqlalchemy import func
from sqlalchemy import select
from sqlalchemy.exc import StatementError
from sqlalchemy.ext.asyncio import async_sessionmaker
from sqlalchemy.ext.asyncio import create_async_engine

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.db import Base
from backend.app.db import get_session_factory
from backend.app.models.clinical import AgentEvent
from backend.app.models.clinical import AgentEventType
from backend.app.models.clinical import AgentExecutionStatus
from backend.app.models.clinical import AlertSeverity
from backend.app.models.clinical import AlertStatus
from backend.app.models.clinical import ClinicalAlert
from backend.app.models.clinical import Hospital
from backend.app.models.clinical import Medication
from backend.app.models.clinical import Override
from backend.app.models.clinical import OverrideDecision
from backend.app.models.clinical import Patient
from backend.app.models.clinical import Prescription
from backend.app.models.clinical import PrescriptionItem
from backend.app.models.clinical import PrescriptionStatus
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole
from backend.app.schemas.clinical import AgentEventCreate
from backend.app.schemas.clinical import UserCreate
from scripts.seed_medx_clinical_demo import seed as seed_clinical_demo


@pytest.fixture
def session_factory():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")

    @event.listens_for(engine.sync_engine, "connect")
    def set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    async def initialize() -> None:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(initialize())
    factory = async_sessionmaker(engine, expire_on_commit=False)
    yield factory
    asyncio.run(engine.dispose())


async def create_foundation_records(session_factory):
    async with session_factory() as session:
        hospital = Hospital(
            name="Clinical Sandbox",
            code="CLINICAL-001",
            region="Chennai",
            formulary_profile={"prototype": True},
        )
        session.add(hospital)
        await session.flush()

        doctor = User(
            hospital_id=hospital.id,
            name="Dr. Test User",
            email="doctor@test.local",
            role=UserRole.DOCTOR,
        )
        medication = Medication(
            generic_name="Ibuprofen Test",
            brand_name="Ibu",
            dosage_form="Tablet",
            strength="400 mg",
            interaction_tags=["warfarin-risk"],
            contraindication_tags=["ckd"],
        )
        patient = Patient(
            hospital_id=hospital.id,
            medical_record_number="MRN-TEST-1",
            name="Patient One",
            age=68,
            sex="F",
            diagnoses=["CKD"],
            allergies=[],
            relevant_labs=[{"name": "eGFR", "value": "38", "simulated": True}],
            active_medications=[{"name": "Warfarin", "simulated": True}],
        )
        session.add_all([doctor, medication, patient])
        await session.flush()

        prescription = Prescription(
            patient_id=patient.id,
            doctor_id=doctor.id,
            hospital_id=hospital.id,
            status=PrescriptionStatus.DRAFT,
            clinical_notes="Clinical foundation persistence test",
        )
        session.add(prescription)
        await session.flush()

        item = PrescriptionItem(
            prescription_id=prescription.id,
            medication_id=medication.id,
            dose="400",
            unit="mg",
            frequency="Every 8 hours",
            duration="5 days",
            route="Oral",
            instructions="Prototype order",
        )
        session.add(item)
        await session.flush()

        alert = ClinicalAlert(
            prescription_id=prescription.id,
            prescription_item_id=item.id,
            alert_type="renal_and_bleeding_risk",
            severity=AlertSeverity.HIGH,
            title="High-risk interaction",
            technical_reason="Simulated risk",
            clinician_explanation="Simulated explanation",
            recommendation="ESCALATE",
            confidence=0.91,
            evidence_source=[{"label": "Simulated"}],
            status=AlertStatus.OPEN,
        )
        session.add(alert)
        await session.flush()

        override = Override(
            alert_id=alert.id,
            doctor_id=doctor.id,
            decision=OverrideDecision.CONTINUE_WITH_OVERRIDE,
            reason_code="pain_management",
            reason_text="Documented prototype override",
        )
        session.add(override)

        agent_event = AgentEvent(
            run_id="run_test",
            correlation_id="case_test",
            hospital_id=hospital.id,
            agent_name="safety_agent",
            event_type=AgentEventType.SAFETY_ASSESSMENT_COMPLETED,
            execution_status=AgentExecutionStatus.COMPLETED,
            input_summary={"prescription_id": prescription.id},
            observation="Observed simulated risk",
            decision="ESCALATE",
            action="Create alert",
            explanation="Prototype decision trace",
            confidence=0.91,
            evidence_references=[{"label": "Simulated federated evidence placeholder"}],
        )
        session.add(agent_event)
        await session.commit()

        return {
            "hospital_id": hospital.id,
            "doctor_id": doctor.id,
            "patient_id": patient.id,
            "medication_id": medication.id,
            "prescription_id": prescription.id,
            "item_id": item.id,
            "alert_id": alert.id,
            "override_id": override.id,
            "agent_event_id": agent_event.id,
        }


def test_all_new_entities_can_be_persisted(session_factory):
    async def scenario():
        ids = await create_foundation_records(session_factory)

        async with session_factory() as session:
            hospital = await session.get(Hospital, ids["hospital_id"])
            doctor = await session.get(User, ids["doctor_id"])
            patient = await session.get(Patient, ids["patient_id"])
            medication = await session.get(Medication, ids["medication_id"])
            prescription = await session.get(Prescription, ids["prescription_id"])
            item = await session.get(PrescriptionItem, ids["item_id"])
            alert = await session.get(ClinicalAlert, ids["alert_id"])
            override = await session.get(Override, ids["override_id"])
            agent_event = await session.get(AgentEvent, ids["agent_event_id"])

        assert hospital is not None
        assert doctor is not None
        assert patient is not None
        assert medication is not None
        assert prescription is not None
        assert item is not None
        assert alert is not None
        assert override is not None
        assert agent_event is not None

    asyncio.run(scenario())


def test_relationships_and_foreign_keys_work(session_factory):
    async def scenario():
        ids = await create_foundation_records(session_factory)

        async with session_factory() as session:
            prescription = await session.get(Prescription, ids["prescription_id"])
            item = await session.get(PrescriptionItem, ids["item_id"])
            alert = await session.get(ClinicalAlert, ids["alert_id"])
            override = await session.get(Override, ids["override_id"])
            agent_event = await session.get(AgentEvent, ids["agent_event_id"])

        assert prescription is not None and prescription.patient_id == ids["patient_id"]
        assert prescription is not None and prescription.doctor_id == ids["doctor_id"]
        assert item is not None and item.medication_id == ids["medication_id"]
        assert alert is not None and alert.prescription_id == ids["prescription_id"]
        assert override is not None and override.alert_id == ids["alert_id"]
        assert agent_event is not None and agent_event.hospital_id == ids["hospital_id"]

    asyncio.run(scenario())


def test_invalid_enum_status_values_are_rejected(session_factory):
    with pytest.raises(ValidationError):
        UserCreate(hospital_id=1, name="Invalid", email="invalid@test.local", role="SURGEON")

    with pytest.raises(ValidationError):
        AgentEventCreate(
            run_id="bad",
            correlation_id="bad",
            hospital_id=1,
            agent_name="agent",
            event_type="NOT_REAL",
            execution_status=AgentExecutionStatus.COMPLETED,
        )

    async def scenario():
        async with session_factory() as session:
            hospital = Hospital(name="Enum Hospital", code="ENUM-001", region="Delhi", formulary_profile={})
            session.add(hospital)
            await session.flush()
            session.add(User(hospital_id=hospital.id, name="Broken Enum", email="broken@test.local", role="INVALID"))
            with pytest.raises(StatementError):
                await session.commit()

    asyncio.run(scenario())


def test_prescription_items_connect_correctly_to_medications(session_factory):
    async def scenario():
        ids = await create_foundation_records(session_factory)

        async with session_factory() as session:
            item = await session.get(PrescriptionItem, ids["item_id"])
            medication = await session.get(Medication, ids["medication_id"])

        assert item is not None and medication is not None
        assert item.medication_id == medication.id
        assert medication.generic_name == "Ibuprofen Test"

    asyncio.run(scenario())


def test_alerts_and_overrides_connect_to_correct_prescription(session_factory):
    async def scenario():
        ids = await create_foundation_records(session_factory)

        async with session_factory() as session:
            alert = await session.get(ClinicalAlert, ids["alert_id"])
            override = await session.get(Override, ids["override_id"])
            prescription = await session.get(Prescription, ids["prescription_id"])

        assert alert is not None and prescription is not None
        assert alert.prescription_id == prescription.id
        assert override is not None and override.alert_id == alert.id

    asyncio.run(scenario())


def test_agent_event_supports_complete_trace_contract(session_factory):
    async def scenario():
        ids = await create_foundation_records(session_factory)

        async with session_factory() as session:
            agent_event = await session.get(AgentEvent, ids["agent_event_id"])

        assert agent_event is not None
        assert agent_event.run_id == "run_test"
        assert agent_event.correlation_id == "case_test"
        assert agent_event.agent_name == "safety_agent"
        assert agent_event.event_type == AgentEventType.SAFETY_ASSESSMENT_COMPLETED
        assert agent_event.execution_status == AgentExecutionStatus.COMPLETED
        assert agent_event.input_summary == {"prescription_id": ids["prescription_id"]}
        assert agent_event.observation
        assert agent_event.decision
        assert agent_event.action
        assert agent_event.explanation
        assert agent_event.confidence == pytest.approx(0.91)
        assert agent_event.evidence_references[0]["label"] == "Simulated federated evidence placeholder"
        assert agent_event.created_at is not None

    asyncio.run(scenario())


def test_seed_script_is_idempotent(tmp_path, monkeypatch):
    async def scenario():
        database_path = tmp_path / "clinical-demo.db"
        database_url = f"sqlite:///{database_path.as_posix()}"
        monkeypatch.setenv("DATABASE_URL", database_url)
        get_session_factory.cache_clear()

        engine = create_async_engine(f"sqlite+aiosqlite:///{database_path.as_posix()}")

        @event.listens_for(engine.sync_engine, "connect")
        def set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        await engine.dispose()

        first = await seed_clinical_demo()
        second = await seed_clinical_demo()

        session_factory_local = get_session_factory()
        async with session_factory_local() as session:
            counts = {
                "hospitals": await session.scalar(select(func.count()).select_from(Hospital)),
                "users": await session.scalar(select(func.count()).select_from(User)),
                "patients": await session.scalar(select(func.count()).select_from(Patient)),
                "medications": await session.scalar(select(func.count()).select_from(Medication)),
                "prescriptions": await session.scalar(select(func.count()).select_from(Prescription)),
                "items": await session.scalar(select(func.count()).select_from(PrescriptionItem)),
                "alerts": await session.scalar(select(func.count()).select_from(ClinicalAlert)),
                "agent_events": await session.scalar(select(func.count()).select_from(AgentEvent)),
            }

        assert first["hospitals_created"] == 1
        assert second["hospitals_created"] == 0
        assert second["alerts_created"] == 0
        assert counts == {
            "hospitals": 3,
            "users": 9,
            "patients": 10,
            "medications": 4,
            "prescriptions": 12,
            "items": 12,
            "alerts": 4,
            "agent_events": 7,
        }

        get_session_factory.cache_clear()

    asyncio.run(scenario())
