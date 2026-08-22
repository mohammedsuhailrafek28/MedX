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
from backend.app.repositories.federation import FederationRepository
from backend.app.services.federation import FederationService


async def run_demo(*, scenario: str, rounds: int, name: str, seed: int) -> dict[str, object]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        repository = FederationRepository(session)
        service = FederationService(repository)
        admins = await repository.list_federation_admins()
        if not admins:
            raise RuntimeError("No federation admins were found. Run the clinical seed first.")
        admin_id = admins[0].id
        experiment = await service.create_experiment(
            admin_id,
            name=name,
            scenario=scenario,
            configured_rounds=rounds,
            deterministic_seed=seed,
        )
        result = await service.run_experiment(admin_id, experiment.id, rounds=rounds)
        return {
            "experiment_id": result["experiment"].id,
            "deterministic_seed": seed,
            "dataset_manifests": [
                {
                    "hospital_code": dataset.hospital_code,
                    "workflow_derived_count": dataset.workflow_derived_count,
                    "synthetic_count": dataset.synthetic_count,
                    "total_local_record_count": dataset.total_count,
                    "positive_rate": dataset.positive_rate,
                    "missing_evidence_rate": dataset.missing_evidence_rate,
                    "train_count": dataset.train_count,
                    "validation_count": dataset.validation_count,
                    "dataset_manifest_hash": dataset.dataset_manifest_hash,
                }
                for dataset in result["datasets"]
            ],
            "connected_hospitals": [
                {
                    "hospital_id": dataset.hospital_id,
                    "hospital_code": dataset.hospital_code,
                    "sample_count": dataset.total_count,
                }
                for dataset in result["datasets"]
            ],
            "current_round": result["experiment"].current_round,
            "round_metrics": [
                {
                    "round_number": row.round_number,
                    "metrics": row.aggregated_metrics,
                    "model_weights_hash": row.model_weights_hash,
                    "artifact_hash": row.artifact_hash,
                    "duration_seconds": row.duration_seconds,
                }
                for row in result["rounds"]
            ],
            "round0_global_metrics": result["round0_global_metrics"],
            "isolated_local_metrics": result["isolated_local_metrics"],
            "final_global_metrics": result["final_global_metrics"],
            "macro_round0_global_metrics": result["macro_round0_global_metrics"],
            "macro_isolated_local_metrics": result["macro_isolated_local_metrics"],
            "macro_final_global_metrics": result["macro_final_global_metrics"],
            "final_model_weights_hash": result["final_model_weights_hash"],
            "final_artifact_hash": result["final_artifact_hash"],
            "artifact_path": result["final_artifact_path"],
            "prototype_limitation": result["limitations"][0] if result["limitations"] else "",
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the MedX Stage 4 real Flower federation demo.")
    parser.add_argument("--scenario", default="baseline")
    parser.add_argument("--rounds", type=int, default=3)
    parser.add_argument("--seed", type=int, default=DEFAULT_DETERMINISTIC_SEED)
    parser.add_argument("--name", default="Stage 4 Flower Demo")
    args = parser.parse_args()
    print(json.dumps(asyncio.run(run_demo(scenario=args.scenario, rounds=args.rounds, name=args.name, seed=args.seed)), indent=2))


if __name__ == "__main__":
    main()
