from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from sqlalchemy import func
from sqlalchemy import select

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.db import get_session_factory
from backend.app.models.clinical import LocalLearningEvidence
from backend.app.models.clinical import NearMiss
from backend.app.models.clinical import Override
from backend.app.models.clinical import PharmacistIntervention
from backend.app.models.clinical import PharmacistReview
from backend.app.models.clinical import Prescription
from backend.app.models.clinical import ClinicalAlert
from backend.app.models.clinical import User
from backend.app.models.clinical import UserRole
from scripts.seed_medx_clinical_demo import seed as seed_clinical_demo


def test_stage3_seed_contains_required_pharmacy_examples(clinical_env):
    async def scenario():
        session_factory = get_session_factory()
        async with session_factory() as session:
            pharmacist = await session.scalar(select(User).where(User.email == "priya.menon@medx-demo.local"))
            assert pharmacist is not None
            assert pharmacist.role == UserRole.PHARMACIST

            routine = await session.scalar(
                select(Prescription).where(Prescription.clinical_notes == "Stage 3 seeded routine pharmacy review")
            )
            override_path = await session.scalar(
                select(Prescription).where(Prescription.clinical_notes == "Stage 3 seeded dangerous override pharmacy path")
            )

            assert routine is not None
            assert override_path is not None

            routine_review = await session.scalar(
                select(PharmacistReview).where(PharmacistReview.prescription_id == routine.id)
            )
            override_review = await session.scalar(
                select(PharmacistReview).where(PharmacistReview.prescription_id == override_path.id)
            )
            override_record = await session.scalar(
                select(Override)
                .join(ClinicalAlert, ClinicalAlert.id == Override.alert_id)
                .where(ClinicalAlert.prescription_id == override_path.id, Override.doctor_id == clinical_env["doctor_id"])
            )

            assert routine_review is not None
            assert override_review is not None
            assert override_record is not None
            assert await session.scalar(select(func.count(NearMiss.id))) >= 1
            assert await session.scalar(select(func.count(PharmacistIntervention.id))) >= 1
            assert await session.scalar(select(func.count(LocalLearningEvidence.id))) >= 1

    asyncio.run(scenario())


def test_stage3_seed_is_idempotent(clinical_env):
    async def scenario():
        session_factory = get_session_factory()
        async with session_factory() as session:
            before = {
                "reviews": await session.scalar(select(func.count(PharmacistReview.id))),
                "interventions": await session.scalar(select(func.count(PharmacistIntervention.id))),
                "near_misses": await session.scalar(select(func.count(NearMiss.id))),
                "evidence": await session.scalar(select(func.count(LocalLearningEvidence.id))),
                "prescriptions": await session.scalar(select(func.count(Prescription.id))),
            }

        await seed_clinical_demo()

        async with session_factory() as session:
            after = {
                "reviews": await session.scalar(select(func.count(PharmacistReview.id))),
                "interventions": await session.scalar(select(func.count(PharmacistIntervention.id))),
                "near_misses": await session.scalar(select(func.count(NearMiss.id))),
                "evidence": await session.scalar(select(func.count(LocalLearningEvidence.id))),
                "prescriptions": await session.scalar(select(func.count(Prescription.id))),
            }

        assert after == before

    asyncio.run(scenario())
