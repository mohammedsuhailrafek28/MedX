import asyncio
import json
import sys
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.main import app


if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


async def main() -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        health = (await client.get("/health")).json()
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

    print(
        json.dumps(
            {
                "health": health["status"],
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
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    asyncio.run(main())
