import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.main import app


if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


async def main() -> None:
    suffix = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    workspace_slug = f"verification-workspace-{suffix}"
    model_slug = f"verification-model-{suffix}"
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        health = (await client.get("/health")).json()
        workspace = (
            await client.post(
                "/api/workspaces",
                json={
                    "slug": workspace_slug,
                    "name": "Verification Workspace",
                    "organization_type": "Clinical Review Group",
                    "description": "Live verification workspace for CRUD-lite platform validation.",
                    "privacy_status": "Patient data remains local",
                },
            )
        ).json()
        model = (
            await client.post(
                "/api/models",
                json={
                    "slug": model_slug,
                    "name": "Verification Research Model",
                    "version": "v1",
                    "modality": "Chest X-Ray",
                    "collaboration_type": "Multi Institution",
                    "workspace_slug": workspace_slug,
                    "status": "Experimental",
                    "evidence_status": "Pending",
                    "explainability_status": "Grad-CAM + SHAP",
                    "privacy_status": "Standard Federated Learning",
                    "monitoring_status": "Healthy",
                    "confidence": 72,
                },
            )
        ).json()
        fetched_workspace = (await client.get(f"/api/workspaces/{workspace_slug}")).json()
        fetched_model = (await client.get(f"/api/models/{model_slug}")).json()
        content = Path("data/sample-artifacts/chestmnist_benchmark_report.md").read_bytes()
        artifact = (
            await client.post(
                "/api/artifacts/upload",
                files={"file": ("chestmnist_benchmark_report.md", content, "text/markdown")},
            )
        ).json()
        review = (await client.post(f"/api/artifacts/{artifact['id']}/analyze")).json()
        await client.post(f"/api/evidence-reviews/{review['id']}/action-plan")
        fetched_artifact = (await client.get(f"/api/artifacts/{artifact['id']}")).json()
        fetched_review = (await client.get(f"/api/evidence-reviews/{review['id']}")).json()
        fetched_plan = (await client.get(f"/api/action-plans/{review['id']}")).json()
        history = (await client.get("/api/evidence-history")).json()
        summary = (await client.get("/api/mission-control/live-summary")).json()
        audit_events = (await client.get("/api/audit-events")).json()

    audit_titles = [event["title"] for event in audit_events]
    required_titles = {
        "Workspace created",
        "Model created",
        "Artifact uploaded",
        "Evidence review generated",
        "Action plan generated",
    }
    missing_titles = sorted(required_titles - set(audit_titles))
    checks = {
        "workspace_persisted": fetched_workspace["slug"] == workspace_slug
        and fetched_workspace["organization_type"] == "Clinical Review Group",
        "model_persisted": fetched_model["slug"] == model_slug
        and fetched_model["collaboration_type"] == "Multi Institution"
        and fetched_model["explainability_status"] == "Grad-CAM + SHAP",
        "artifact_persisted": fetched_artifact["id"] == artifact["id"] and fetched_artifact["status"] == "analyzed",
        "review_persisted": fetched_review["id"] == review["id"],
        "action_plan_persisted": len(fetched_plan) > 0,
        "audit_events_created": not missing_titles,
        "summary_updated": summary["workspaces"] >= 1 and summary["models"] >= 1 and summary["audit_events"] >= 1,
        "audit_fetch_available": len(audit_events) > 0,
    }
    failed_checks = [name for name, passed in checks.items() if not passed]
    if failed_checks:
        raise RuntimeError(f"Live verification failed: {failed_checks}; missing audit titles: {missing_titles}")

    print(
        json.dumps(
            {
                "health": health["status"],
                "workspace_slug": workspace["slug"],
                "workspace_organization_type": fetched_workspace["organization_type"],
                "model_slug": model["slug"],
                "model_collaboration_type": fetched_model["collaboration_type"],
                "model_explainability_status": fetched_model["explainability_status"],
                "artifact_id": artifact["id"],
                "artifact_status": fetched_artifact["status"],
                "review_id": review["id"],
                "evidence_strength": fetched_review["evidence_strength"],
                "privacy_status": fetched_review["privacy_status"],
                "explainability_status": fetched_review["explainability_status"],
                "calibration_status": fetched_review["calibration_status"],
                "deployment_readiness": fetched_review["deployment_readiness"],
                "action_plan_count": len(fetched_plan),
                "first_action": fetched_plan[0]["title"],
                "history_count": len(history),
                "latest_history_review": history[0]["review_id"] if history else None,
                "live_summary": summary,
                "audit_event_count": len(audit_events),
                "latest_audit_event": audit_events[0]["title"] if audit_events else None,
                "checks": checks,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    asyncio.run(main())
