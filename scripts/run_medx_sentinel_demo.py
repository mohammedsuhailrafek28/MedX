from __future__ import annotations

import argparse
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
from backend.app.federation.contracts import DEFAULT_DETERMINISTIC_SEED
from backend.app.repositories.sentinel import SentinelRepository
from backend.app.services.sentinel import SentinelService


async def run_sentinel_demo(*, scenario: str, rounds: int, seed: int, compare_fedavg: bool, name: str):
    session_factory = get_session_factory()
    async with session_factory() as session:
        repository = SentinelRepository(session)
        admins = await repository.list_admins()
        if not admins:
            raise RuntimeError("No federation admins were found. Run the clinical seed first.")
        admin_id = admins[0].id
        service = SentinelService(repository)
        result = await service.compare(admin_id, scenario=scenario, rounds=rounds, seed=seed, name=name)
        output = {
            "scenario": result["scenario"],
            "seed": result["seed"],
            "rounds": result["rounds"],
            "compare_fedavg": compare_fedavg,
            "baseline_experiment_id": result["baseline_experiment_id"],
            "sentinel_experiment_id": result["sentinel_experiment_id"],
            "baseline_metrics": result["baseline_metrics"],
            "sentinel_metrics": result["sentinel_metrics"],
            "false_negative_comparison": result["false_negative_comparison"],
            "client_actions": result["client_actions"],
            "site_safety_recommendations": result["site_safety_recommendations"],
            "baseline_model_hash": result["baseline_model_hash"],
            "protected_model_hash": result["protected_model_hash"],
            "prototype_limitation": result["limitations"][0],
            "limitations": result["limitations"],
        }
        return output


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the MedX Stage 5 Sentinel Flower protection demo.")
    parser.add_argument("--scenario", default="baseline", choices=["baseline", "noisy", "poisoning", "sign_flip", "integrity_failure", "low_quality"])
    parser.add_argument("--rounds", type=int, default=3)
    parser.add_argument("--seed", type=int, default=DEFAULT_DETERMINISTIC_SEED)
    parser.add_argument("--compare-fedavg", action="store_true")
    parser.add_argument("--name", default="Stage 5 Sentinel Demo")
    args = parser.parse_args()
    result = asyncio.run(
        run_sentinel_demo(
            scenario=args.scenario,
            rounds=args.rounds,
            seed=args.seed,
            compare_fedavg=args.compare_fedavg,
            name=args.name,
        )
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
