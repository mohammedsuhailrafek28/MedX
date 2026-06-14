from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.db import get_session_factory
from backend.app.repositories.platform_repository import PlatformRepository


WORKSPACES = [
    {
        "slug": "apollo",
        "name": "Apollo Collaborative Network",
        "organization_type": "Hospital Network",
        "description": "Hospital-led workspace for collaborative chest imaging evidence and model review.",
        "status": "Active",
        "privacy_status": "Patient data remains local",
        "evidence_count": 6,
        "model_count": 0,
    },
    {
        "slug": "aiims-research",
        "name": "AIIMS Research Workspace",
        "organization_type": "Academic Research Lab",
        "description": "Academic research workspace for evidence review, threshold analysis, and readiness gaps.",
        "status": "Research",
        "privacy_status": "Patient data remains local",
        "evidence_count": 4,
        "model_count": 0,
    },
    {
        "slug": "fortis-network",
        "name": "Fortis Network",
        "organization_type": "Hospital Network",
        "description": "Multi-institution workspace for model monitoring and privacy-readiness review.",
        "status": "Active",
        "privacy_status": "Patient data remains local",
        "evidence_count": 2,
        "model_count": 0,
    },
]

MODELS = [
    {
        "workspace_slug": "apollo",
        "slug": "pneumonia-detection-v1-4",
        "name": "Pneumonia Detection",
        "version": "v1.4",
        "modality": "Chest X-Ray",
        "collaboration_type": "Multi Institution",
        "status": "Healthy",
        "evidence_status": "Available",
        "explainability_status": "Available",
        "privacy_status": "High",
        "monitoring_status": "Monitoring",
        "confidence": 84,
    },
    {
        "workspace_slug": "aiims-research",
        "slug": "chest-xray-foundation-model",
        "name": "Chest X-Ray Foundation Model",
        "version": "v2.1",
        "modality": "Chest X-Ray",
        "collaboration_type": "Multi Institution",
        "status": "Monitoring",
        "evidence_status": "Available",
        "explainability_status": "Available",
        "privacy_status": "High",
        "monitoring_status": "Stable with warnings",
        "confidence": 81,
    },
    {
        "workspace_slug": "fortis-network",
        "slug": "retina-screening-v2",
        "name": "Retina Screening",
        "version": "v2",
        "modality": "Retina",
        "collaboration_type": "Multi Institution",
        "status": "Experimental",
        "evidence_status": "Pending",
        "explainability_status": "Available",
        "privacy_status": "High",
        "monitoring_status": "Needs Review",
        "confidence": 78,
    },
]


async def seed() -> dict[str, int]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        repo = PlatformRepository(session)
        workspaces = [await repo.create_workspace(**workspace) for workspace in WORKSPACES]
        models = []
        for model in MODELS:
            data = dict(model)
            workspace_slug = str(data.pop("workspace_slug"))
            models.append(await repo.create_model(workspace_slug=workspace_slug, **data))
        summary = await repo.live_summary()
        return {
            "seeded_workspaces": len(workspaces),
            "seeded_models": len(models),
            "total_workspaces": int(summary["workspaces"]),
            "total_models": int(summary["models"]),
            "audit_events": int(summary["audit_events"]),
        }


if __name__ == "__main__":
    print(json.dumps(asyncio.run(seed()), indent=2))
