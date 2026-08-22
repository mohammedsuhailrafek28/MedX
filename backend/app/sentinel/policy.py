from __future__ import annotations

from backend.app.sentinel.contracts import SENTINEL_POLICY_VERSION
from backend.app.sentinel.contracts import SentinelPolicy


def default_policy() -> SentinelPolicy:
    return SentinelPolicy(version=SENTINEL_POLICY_VERSION)


def policy_document(policy: SentinelPolicy | None = None) -> dict[str, object]:
    current = policy or default_policy()
    return {
        "version": current.version,
        "hard_integrity_rules": [
            "feature schema must match the federation schema",
            "parameter tensors must match the previous global shapes",
            "all parameter values must be finite",
            "parameter hash must match submitted parameters",
            "client execution status must be completed",
            "sample count and manifest metadata must be plausible",
        ],
        "adaptive_update_trust_signals": {
            "update_norm": "median and median absolute deviation across current peer updates",
            "direction": "cosine agreement with the peer-median update direction",
            "history": "deviation from the hospital's prior accepted/downweighted update norms",
            "quality": "local recall/F1/loss and evidence volume",
            "provenance": "workflow-derived versus deterministic synthetic mix is summarized but not treated as malicious by itself",
        },
        "aggregation_policy": {
            "ACCEPT": 1.0,
            "DOWNWEIGHT": [current.noisy_downweight_multiplier, current.low_quality_downweight_multiplier],
            "QUARANTINE": 0.0,
            "min_valid_clients": current.min_valid_clients,
        },
        "site_safety_policy": {
            "recall_regression_flag": current.recall_regression_flag,
            "recall_regression_fallback": current.recall_regression_fallback,
            "false_negative_regression_fallback": current.false_negative_regression_fallback,
            "low_recall_floor": current.low_recall_floor,
        },
    }
