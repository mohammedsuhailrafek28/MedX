from __future__ import annotations

from backend.app.sentinel.contracts import AggregationAction
from backend.app.sentinel.contracts import DeploymentRecommendation


def integrity_explanation(*, hospital_code: str, flags: list[str], signal_summary: dict[str, object]) -> str:
    if flags:
        return (
            f"{hospital_code} update failed hard integrity checks: {', '.join(flags)}. "
            "The update is quarantined before aggregation because schema, finite-value, metadata, and manifest checks must pass."
        )
    return (
        f"{hospital_code} update passed integrity checks. Observed schema {signal_summary.get('feature_schema_version')}, "
        f"{signal_summary.get('sample_count')} samples, matching manifest, finite parameters, and consistent parameter hash."
    )


def trust_explanation(
    *,
    hospital_code: str,
    flags: list[str],
    action: AggregationAction,
    multiplier: float,
    signal_scores: dict[str, float],
) -> str:
    peer_note = (
        f"Peer/history comparison produced norm score {signal_scores.get('norm', 0):.1f}, "
        f"direction score {signal_scores.get('direction', 0):.1f}, and quality score {signal_scores.get('quality', 0):.1f}."
    )
    if action == AggregationAction.QUARANTINE:
        consequence = "Its contribution weight becomes zero and its parameters are excluded from aggregation."
    elif action == AggregationAction.DOWNWEIGHT:
        consequence = f"Its contribution remains visible but sample weight is multiplied by {multiplier:.2f}."
    else:
        consequence = "Its update participates with normal sample-weighted FedAvg semantics."
    flag_note = f" Flags: {', '.join(flags)}." if flags else " No adaptive anomaly flags were triggered."
    return f"{hospital_code} update trust assessment completed. {peer_note}{flag_note} Decision: {action.value}. {consequence}"


def site_safety_explanation(
    *,
    hospital_code: str,
    recommendation: DeploymentRecommendation,
    metric_deltas: dict[str, float],
    flags: list[str],
) -> str:
    recall_delta = metric_deltas.get("recall_vs_isolated_local", 0.0)
    fn_delta = metric_deltas.get("false_negative_delta_vs_isolated_local", 0.0)
    if recommendation == DeploymentRecommendation.ALLOW:
        action = "Global deployment is allowed for this prototype hospital distribution."
    elif recommendation == DeploymentRecommendation.FLAG_FOR_REVIEW:
        action = "Operator review is recommended before using the global model at this site."
    else:
        action = "The site should abstain to the isolated local fallback in this prototype evaluation."
    flag_note = f" Flags: {', '.join(flags)}." if flags else " No site-safety regression flags were triggered."
    return (
        f"{hospital_code} site-safety assessment compared round-0, isolated-local, previous-global, and current-global metrics. "
        f"Recall delta versus isolated local is {recall_delta:.4f}; false-negative delta is {fn_delta:.1f}.{flag_note} "
        f"Recommendation: {recommendation.value}. {action}"
    )
