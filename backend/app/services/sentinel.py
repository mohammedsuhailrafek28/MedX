from __future__ import annotations

from backend.app.repositories.federation import FederationRepository
from backend.app.repositories.sentinel import SentinelRepository
from backend.app.models.sentinel import SentinelComparisonProof
from backend.app.models.sentinel import SentinelProofVerificationStatus
from backend.app.sentinel import SENTINEL_LIMITATIONS
from backend.app.sentinel.policy import policy_document
from backend.app.sentinel.scenarios import SUPPORTED_SENTINEL_SCENARIOS
from backend.app.sentinel.scenarios import canonical_scenario_name
from backend.app.services.clinical_errors import ClinicalServiceError
from backend.app.services.federation import FederationService


class SentinelService:
    def __init__(self, sentinel_repository: SentinelRepository):
        self.repository = sentinel_repository

    async def _require_admin(self, admin_id: int):
        admin = await self.repository.get_admin(admin_id)
        if admin is None:
            raise ClinicalServiceError(403, "Prototype Sentinel workflow requires a federation admin identity")
        return admin

    async def prototype_context(self):
        admins = await self.repository.list_admins()
        return {
            "admin_header_name": "X-Federation-Admin-Id",
            "recommended_admin_id_env_var": "NEXT_PUBLIC_MEDX_FEDERATION_ADMIN_ID",
            "policy": policy_document(),
            "supported_scenarios": sorted(SUPPORTED_SENTINEL_SCENARIOS),
            "limitations": SENTINEL_LIMITATIONS,
            "admins": [{"id": admin.id, "name": admin.name, "email": admin.email, "hospital_id": admin.hospital_id} for admin in admins],
        }

    async def list_runs(self, admin_id: int):
        await self._require_admin(admin_id)
        return await self.repository.list_runs()

    async def list_comparison_proofs(self, admin_id: int):
        await self._require_admin(admin_id)
        return await self.repository.list_comparison_proofs()

    async def replay_proof(self, admin_id: int, proof_id: int):
        await self._require_admin(admin_id)
        proof = await self.repository.get_comparison_proof(proof_id)
        if proof is None:
            raise ClinicalServiceError(404, "Sentinel comparison proof not found")
        run = await self.get_run(admin_id, proof.sentinel_run_id)
        return {"label": "Replay of verified persisted run", "proof": proof, "run": run}

    async def get_run(self, admin_id: int, run_id: int):
        await self._require_admin(admin_id)
        run = await self.repository.get_run(run_id)
        if run is None:
            raise ClinicalServiceError(404, "Sentinel run not found")
        return {"run": run, "client_assessments": run.client_assessments, "site_assessments": run.site_assessments, "events": run.events}

    async def list_events(self, admin_id: int, run_id: int):
        await self._require_admin(admin_id)
        await self.get_run(admin_id, run_id)
        return await self.repository.list_events(run_id)

    async def list_client_assessments(self, admin_id: int, run_id: int):
        await self._require_admin(admin_id)
        await self.get_run(admin_id, run_id)
        return await self.repository.list_client_assessments(run_id)

    async def list_site_assessments(self, admin_id: int, run_id: int):
        await self._require_admin(admin_id)
        await self.get_run(admin_id, run_id)
        return await self.repository.list_site_assessments(run_id)

    async def list_trust_states(self, admin_id: int):
        await self._require_admin(admin_id)
        return await self.repository.list_trust_states()

    async def get_trust_state(self, admin_id: int, hospital_id: int):
        await self._require_admin(admin_id)
        state = await self.repository.get_trust_state(hospital_id)
        if state is None:
            raise ClinicalServiceError(404, "Hospital trust state not found")
        return state

    async def compare(self, admin_id: int, *, scenario: str, rounds: int, seed: int, name: str):
        await self._require_admin(admin_id)
        scenario = canonical_scenario_name(scenario)
        if scenario not in SUPPORTED_SENTINEL_SCENARIOS:
            raise ClinicalServiceError(400, f"Unsupported Sentinel scenario: {scenario}")
        federation = FederationService(FederationRepository(self.repository.session))
        baseline = await federation.create_experiment(
            admin_id,
            name=f"{name} ordinary FedAvg",
            scenario=scenario,
            configured_rounds=rounds,
            deterministic_seed=seed,
        )
        baseline_result = await federation.run_experiment(admin_id, baseline.id, rounds=rounds, sentinel_enabled=False)
        protected = await federation.create_experiment(
            admin_id,
            name=f"{name} Sentinel protected",
            scenario=scenario,
            configured_rounds=rounds,
            deterministic_seed=seed,
        )
        sentinel_result = await federation.run_experiment(admin_id, protected.id, rounds=rounds, sentinel_enabled=True)
        latest_run = (await self.repository.list_runs())[0]
        hospitals_by_id = {hospital.id: hospital for hospital in await self.repository.list_hospitals()}
        client_actions = [
            {
                "hospital_id": row.hospital_id,
                "hospital_code": hospitals_by_id[row.hospital_id].code if row.hospital_id in hospitals_by_id else f"HOSPITAL-{row.hospital_id}",
                "round_number": row.round_number,
                "trust_score": row.update_trust_score,
                "action": row.aggregation_action.value,
                "multiplier": row.trust_multiplier,
                "effective_weight": row.effective_aggregation_weight,
                "flags": row.flags,
            }
            for row in await self.repository.list_client_assessments(latest_run.id)
        ]
        site_recommendations = [
            {
                "hospital_id": row.hospital_id,
                "hospital_code": hospitals_by_id[row.hospital_id].code if row.hospital_id in hospitals_by_id else f"HOSPITAL-{row.hospital_id}",
                "round_number": row.round_number,
                "recommendation": row.deployment_recommendation.value,
                "fallback": row.fallback_recommendation,
                "flags": row.flags,
                "metric_deltas": row.metric_deltas,
            }
            for row in await self.repository.list_site_assessments(latest_run.id)
        ]
        baseline_manifest = baseline_result["experiment"].dataset_manifest_hash
        sentinel_manifest = sentinel_result["experiment"].dataset_manifest_hash
        verification_status = SentinelProofVerificationStatus.VERIFIED
        verification_summary = {
            "pairing": "explicit",
            "scenario_match": baseline.scenario == protected.scenario == scenario,
            "seed_match": baseline.deterministic_seed == protected.deterministic_seed == seed,
            "round_count_match": baseline_result["experiment"].current_round == sentinel_result["experiment"].current_round == rounds,
            "dataset_manifest_match": baseline_manifest == sentinel_manifest,
            "schema_match": baseline.feature_schema_version == protected.feature_schema_version,
            "model_type_match": baseline.model_type == protected.model_type,
            "hashes_present": bool(baseline_result["final_model_weights_hash"] and sentinel_result["final_model_weights_hash"]),
        }
        if not all(bool(value) for key, value in verification_summary.items() if key != "pairing"):
            verification_status = SentinelProofVerificationStatus.FAILED
        proof = SentinelComparisonProof(
            scenario=scenario,
            deterministic_seed=seed,
            round_count=rounds,
            dataset_manifest_hash=sentinel_manifest,
            feature_schema_version=protected.feature_schema_version,
            model_type=protected.model_type,
            baseline_experiment_id=baseline.id,
            sentinel_experiment_id=protected.id,
            sentinel_run_id=latest_run.id,
            baseline_model_hash=baseline_result["final_model_weights_hash"],
            protected_model_hash=sentinel_result["final_model_weights_hash"],
            baseline_metrics=baseline_result["macro_final_global_metrics"],
            sentinel_metrics=sentinel_result["macro_final_global_metrics"],
            client_actions=client_actions,
            site_recommendations=site_recommendations,
            verification_status=verification_status,
            verification_summary=verification_summary,
            limitations=SENTINEL_LIMITATIONS,
        )
        self.repository.session.add(proof)
        await self.repository.commit()
        return {
            "scenario": scenario,
            "seed": seed,
            "rounds": rounds,
            "baseline_experiment_id": baseline.id,
            "sentinel_experiment_id": protected.id,
            "sentinel_run_id": latest_run.id,
            "baseline_metrics": baseline_result["macro_final_global_metrics"],
            "sentinel_metrics": sentinel_result["macro_final_global_metrics"],
            "client_actions": client_actions,
            "site_safety_recommendations": site_recommendations,
            "baseline_model_hash": baseline_result["final_model_weights_hash"],
            "protected_model_hash": sentinel_result["final_model_weights_hash"],
            "false_negative_comparison": {
                "baseline": baseline_result["macro_final_global_metrics"].get("macro", {}).get("false_negative_count", 0.0),
                "sentinel": sentinel_result["macro_final_global_metrics"].get("macro", {}).get("false_negative_count", 0.0),
            },
            "limitations": SENTINEL_LIMITATIONS,
        }
