from __future__ import annotations

from random import Random

import numpy as np

from backend.app.federation.contracts import FEATURE_SCHEMA_VERSION
from backend.app.federation.model import hash_parameters


BASELINE_SCENARIO = "baseline"
NOISY_SCENARIO = "noisy"
POISONING_SCENARIO = "poisoning"
INTEGRITY_FAILURE_SCENARIO = "integrity_failure"
LOW_QUALITY_SCENARIO = "low_quality"
SUPPORTED_SENTINEL_SCENARIOS = {
    BASELINE_SCENARIO,
    NOISY_SCENARIO,
    POISONING_SCENARIO,
    "sign_flip",
    INTEGRITY_FAILURE_SCENARIO,
    LOW_QUALITY_SCENARIO,
}


def canonical_scenario_name(name: str) -> str:
    lowered = name.strip().lower()
    if lowered == "sign_flip":
        return POISONING_SCENARIO
    return lowered or BASELINE_SCENARIO


def scenario_label(name: str) -> str:
    scenario = canonical_scenario_name(name)
    if scenario == BASELINE_SCENARIO:
        return "Deterministic baseline prototype simulation"
    if scenario == NOISY_SCENARIO:
        return "Deterministic noisy-update prototype simulation"
    if scenario == POISONING_SCENARIO:
        return "Deterministic sign-flip poisoning prototype simulation"
    if scenario == INTEGRITY_FAILURE_SCENARIO:
        return "Deterministic integrity-failure prototype simulation"
    if scenario == LOW_QUALITY_SCENARIO:
        return "Deterministic low-quality-update prototype simulation"
    return "Deterministic Sentinel prototype simulation"


def scenario_target_hospital_code(scenario: str) -> str | None:
    scenario = canonical_scenario_name(scenario)
    if scenario == NOISY_SCENARIO:
        return "MEDX-ALG-003"
    if scenario in {POISONING_SCENARIO, INTEGRITY_FAILURE_SCENARIO, LOW_QUALITY_SCENARIO}:
        return "MEDX-REN-002"
    return None


def apply_scenario_to_fit_metrics(
    *,
    scenario: str,
    hospital_code: str,
    round_number: int,
    seed: int,
    previous_parameters: list[np.ndarray],
    parameters: list[np.ndarray],
    metrics: dict[str, object],
) -> tuple[list[np.ndarray], dict[str, object], list[str]]:
    scenario = canonical_scenario_name(scenario)
    target = scenario_target_hospital_code(scenario)
    if target != hospital_code:
        return parameters, metrics, []

    next_metrics = dict(metrics)
    flags: list[str] = [f"scenario_{scenario}"]
    if scenario == NOISY_SCENARIO:
        rng = Random(seed + round_number * 1009 + len(hospital_code))
        transformed = []
        for before, after in zip(previous_parameters, parameters, strict=True):
            scale = max(float(np.std(after - before)), 0.01) * 3.5
            noise = np.array([rng.uniform(-scale, scale) for _ in range(after.size)], dtype=after.dtype).reshape(after.shape)
            transformed.append(after + noise)
        next_metrics["parameter_hash"] = hash_parameters(transformed)
        next_metrics["update_norm"] = _update_norm(previous_parameters, transformed)
        return transformed, next_metrics, flags

    if scenario == POISONING_SCENARIO:
        transformed = [before - ((after - before) * 4.0) for before, after in zip(previous_parameters, parameters, strict=True)]
        next_metrics["parameter_hash"] = hash_parameters(transformed)
        next_metrics["update_norm"] = _update_norm(previous_parameters, transformed)
        return transformed, next_metrics, flags

    if scenario == INTEGRITY_FAILURE_SCENARIO:
        transformed = [array.copy() for array in parameters]
        transformed[0] = transformed[0].copy()
        transformed[0].reshape(-1)[0] = np.nan
        next_metrics["parameter_hash"] = hash_parameters(transformed)
        next_metrics["update_norm"] = _update_norm(previous_parameters, transformed)
        return transformed, next_metrics, flags

    if scenario == LOW_QUALITY_SCENARIO:
        next_metrics["recall"] = 0.05
        next_metrics["f1"] = 0.08
        next_metrics["loss"] = max(float(next_metrics.get("loss", 1.0)), 1.2)
        next_metrics["parameter_hash"] = hash_parameters(parameters)
        return parameters, next_metrics, flags

    next_metrics["feature_schema_version"] = FEATURE_SCHEMA_VERSION
    return parameters, next_metrics, []


def _update_norm(previous: list[np.ndarray], current: list[np.ndarray]) -> float:
    value = 0.0
    for before, after in zip(previous, current, strict=True):
        delta = after - before
        value += float((((delta) ** 2).sum()) ** 0.5)
    return value
