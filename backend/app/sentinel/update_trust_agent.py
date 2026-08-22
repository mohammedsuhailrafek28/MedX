from __future__ import annotations

import math

import numpy as np

from backend.app.sentinel.contracts import AggregationAction
from backend.app.sentinel.contracts import SentinelClientDecision
from backend.app.sentinel.contracts import SentinelPolicy
from backend.app.sentinel.contracts import SentinelUpdateEnvelope
from backend.app.sentinel.contracts import UpdateTrustDecision
from backend.app.sentinel.explanation import trust_explanation


def _flatten_update(envelope: SentinelUpdateEnvelope) -> np.ndarray:
    pieces = [(current - previous).reshape(-1) for current, previous in zip(envelope.parameters, envelope.previous_parameters, strict=True)]
    if not pieces:
        return np.array([], dtype=np.float32)
    return np.concatenate(pieces).astype(np.float64)


def _median_absolute_deviation(values: list[float]) -> float:
    if not values:
        return 0.0
    median = float(np.median(values))
    return float(np.median([abs(value - median) for value in values]))


def _score_from_deviation(value: float, median: float, mad: float, moderate: float, severe: float) -> tuple[float, str | None]:
    scale = mad if mad > 1e-9 else max(abs(median), 1.0) * 0.05
    ratio = abs(value - median) / scale
    if ratio >= severe:
        return 15.0, "severe_peer_norm_deviation"
    if ratio >= moderate:
        return 55.0, "moderate_peer_norm_deviation"
    return max(70.0, 100.0 - ratio * 8.0), None


class UpdateTrustAgent:
    name = "update_trust_agent"

    def assess(
        self,
        envelope: SentinelUpdateEnvelope,
        *,
        peer_envelopes: list[SentinelUpdateEnvelope],
        historical_decisions: list[SentinelClientDecision],
        policy: SentinelPolicy,
    ) -> UpdateTrustDecision:
        flags: list[str] = []
        peer_norms = [peer.update_norm for peer in peer_envelopes]
        norm_median = float(np.median(peer_norms)) if peer_norms else envelope.update_norm
        norm_mad = _median_absolute_deviation(peer_norms)
        norm_score, norm_flag = _score_from_deviation(
            envelope.update_norm,
            norm_median,
            norm_mad,
            policy.moderate_deviation_mad_multiplier,
            policy.severe_deviation_mad_multiplier,
        )
        if norm_flag:
            flags.append(norm_flag)

        update_vector = _flatten_update(envelope)
        peer_vectors = [_flatten_update(peer) for peer in peer_envelopes if peer.hospital_id != envelope.hospital_id]
        peer_direction = np.median(np.stack(peer_vectors), axis=0) if peer_vectors else update_vector
        denom = float(np.linalg.norm(update_vector) * np.linalg.norm(peer_direction))
        cosine = 1.0 if denom <= 1e-12 else float(np.dot(update_vector, peer_direction) / denom)
        if cosine <= policy.cosine_quarantine_threshold:
            direction_score = 5.0
            flags.append("opposes_peer_update_direction")
        elif cosine < policy.cosine_downweight_threshold:
            direction_score = 45.0
            flags.append("weak_peer_direction_agreement")
        else:
            direction_score = min(100.0, 70.0 + max(0.0, cosine) * 30.0)

        recall = float(envelope.local_metrics.get("recall", 0.0))
        f1 = float(envelope.local_metrics.get("f1", 0.0))
        loss = float(envelope.local_metrics.get("loss", 0.0))
        quality_score = max(0.0, min(100.0, (recall * 45.0) + (f1 * 35.0) + max(0.0, 1.0 - loss) * 20.0))
        if envelope.sample_count < policy.min_sample_count:
            quality_score -= 20.0
            flags.append("insufficient_evidence_volume")
        if recall < 0.25 and f1 < 0.25:
            quality_score -= 25.0
            flags.append("low_quality_local_update_metrics")
        quality_score = max(0.0, quality_score)

        own_history = [decision.update_norm for decision in historical_decisions if decision.hospital_id == envelope.hospital_id]
        history_score = 80.0
        if len(own_history) >= 2:
            history_median = float(np.median(own_history))
            history_mad = _median_absolute_deviation(own_history)
            history_score, history_flag = _score_from_deviation(
                envelope.update_norm,
                history_median,
                history_mad,
                policy.moderate_deviation_mad_multiplier,
                policy.severe_deviation_mad_multiplier,
            )
            if history_flag:
                flags.append(f"history_{history_flag}")

        trust_score = max(0.0, min(100.0, norm_score * 0.3 + direction_score * 0.35 + quality_score * 0.25 + history_score * 0.1))
        action = AggregationAction.ACCEPT
        multiplier = 1.0
        if ("opposes_peer_update_direction" in flags and "severe_peer_norm_deviation" in flags) or trust_score < 30.0:
            action = AggregationAction.QUARANTINE
            multiplier = 0.0
        elif trust_score < 70.0 or any(flag in flags for flag in ["severe_peer_norm_deviation", "moderate_peer_norm_deviation", "low_quality_local_update_metrics", "weak_peer_direction_agreement"]):
            action = AggregationAction.DOWNWEIGHT
            multiplier = policy.noisy_downweight_multiplier if "severe_peer_norm_deviation" in flags else policy.low_quality_downweight_multiplier
        if not math.isfinite(trust_score):
            trust_score = 0.0
            action = AggregationAction.QUARANTINE
            multiplier = 0.0
            flags.append("non_finite_trust_score")

        signal_scores = {
            "norm": float(norm_score),
            "direction": float(direction_score),
            "quality": float(quality_score),
            "history": float(history_score),
            "cosine_similarity": float(cosine),
            "peer_norm_median": float(norm_median),
            "peer_norm_mad": float(norm_mad),
        }
        return UpdateTrustDecision(
            trust_score=float(trust_score),
            signal_scores=signal_scores,
            flags=sorted(set(flags)),
            aggregation_action=action,
            aggregation_multiplier=float(multiplier),
            explanation=trust_explanation(
                hospital_code=envelope.hospital_code,
                flags=sorted(set(flags)),
                action=action,
                multiplier=multiplier,
                signal_scores=signal_scores,
            ),
        )
