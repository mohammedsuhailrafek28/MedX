from __future__ import annotations

import numpy as np

from backend.app.federation.contracts import FEATURE_SCHEMA_VERSION
from backend.app.federation.model import hash_parameters
from backend.app.sentinel.contracts import IntegrityDecision
from backend.app.sentinel.contracts import SentinelUpdateEnvelope
from backend.app.sentinel.explanation import integrity_explanation


class IntegrityAgent:
    name = "integrity_agent"

    def assess(self, envelope: SentinelUpdateEnvelope) -> IntegrityDecision:
        flags: list[str] = []
        shape_pairs = [(tuple(current.shape), tuple(previous.shape)) for current, previous in zip(envelope.parameters, envelope.previous_parameters, strict=False)]
        if envelope.feature_schema_version != FEATURE_SCHEMA_VERSION:
            flags.append("schema_mismatch")
        if len(envelope.parameters) != len(envelope.previous_parameters) or any(current != previous for current, previous in shape_pairs):
            flags.append("invalid_parameter_dimensions")
        if any(not np.isfinite(array).all() for array in envelope.parameters):
            flags.append("non_finite_parameters")
        if hash_parameters(envelope.parameters) != envelope.parameter_hash:
            flags.append("hash_inconsistency")
        if envelope.execution_status != "COMPLETED":
            flags.append("client_training_incomplete")
        if envelope.sample_count <= 0 or envelope.sample_count < len(envelope.parameters):
            flags.append("impossible_sample_count")
        if not envelope.dataset_manifest_hash or envelope.dataset_manifest_hash != envelope.expected_manifest_hash:
            flags.append("manifest_integrity_failure")
        required_metrics = {"loss", "accuracy", "precision", "recall", "f1", "abstention_recall", "false_negative_count"}
        if required_metrics.difference(envelope.local_metrics):
            flags.append("missing_update_metadata")

        signal_summary: dict[str, object] = {
            "feature_schema_version": envelope.feature_schema_version,
            "parameter_shapes": [list(shape) for shape in shape_pairs],
            "parameter_hash": envelope.parameter_hash,
            "sample_count": envelope.sample_count,
            "dataset_manifest_hash": envelope.dataset_manifest_hash,
            "expected_manifest_hash": envelope.expected_manifest_hash,
            "execution_status": envelope.execution_status,
        }
        return IntegrityDecision(
            status="PASSED" if not flags else "FAILED",
            passed=not flags,
            flags=flags,
            signal_summary=signal_summary,
            explanation=integrity_explanation(hospital_code=envelope.hospital_code, flags=flags, signal_summary=signal_summary),
        )
