from __future__ import annotations

from backend.app.sentinel.contracts import DeploymentRecommendation
from backend.app.sentinel.contracts import SentinelPolicy
from backend.app.sentinel.contracts import SiteSafetyDecision
from backend.app.sentinel.explanation import site_safety_explanation


class SiteSafetyAgent:
    name = "site_safety_agent"

    def assess(
        self,
        *,
        hospital_id: int,
        hospital_code: str,
        round_number: int,
        round0_metrics: dict[str, float],
        isolated_local_metrics: dict[str, float],
        previous_global_metrics: dict[str, float] | None,
        current_global_metrics: dict[str, float],
        policy: SentinelPolicy,
    ) -> SiteSafetyDecision:
        flags: list[str] = []
        recall_delta_isolated = float(current_global_metrics.get("recall", 0.0)) - float(isolated_local_metrics.get("recall", 0.0))
        recall_delta_round0 = float(current_global_metrics.get("recall", 0.0)) - float(round0_metrics.get("recall", 0.0))
        previous_recall = float((previous_global_metrics or round0_metrics).get("recall", 0.0))
        recall_delta_previous = float(current_global_metrics.get("recall", 0.0)) - previous_recall
        fn_delta_isolated = float(current_global_metrics.get("false_negative_count", 0.0)) - float(
            isolated_local_metrics.get("false_negative_count", 0.0)
        )
        metric_deltas = {
            "recall_vs_isolated_local": recall_delta_isolated,
            "recall_vs_round0_global": recall_delta_round0,
            "recall_vs_previous_global": recall_delta_previous,
            "false_negative_delta_vs_isolated_local": fn_delta_isolated,
            "f1_vs_isolated_local": float(current_global_metrics.get("f1", 0.0)) - float(isolated_local_metrics.get("f1", 0.0)),
        }

        recommendation = DeploymentRecommendation.ALLOW
        if recall_delta_isolated <= -policy.recall_regression_flag:
            flags.append("site_specific_recall_regression_vs_local")
            recommendation = DeploymentRecommendation.FLAG_FOR_REVIEW
        if recall_delta_previous <= -policy.recall_regression_flag:
            flags.append("global_round_recall_regression")
            recommendation = DeploymentRecommendation.FLAG_FOR_REVIEW
        fallback_recall_regression = (
            policy.recall_regression_fallback > 0
            and recall_delta_isolated <= -policy.recall_regression_fallback
        )
        fallback_false_negative_regression = (
            policy.false_negative_regression_fallback > 0
            and fn_delta_isolated >= policy.false_negative_regression_fallback
        )
        fallback_low_recall = (
            policy.low_recall_floor > 0
            and float(current_global_metrics.get("recall", 0.0)) < policy.low_recall_floor
            and (recall_delta_isolated < 0 or recall_delta_previous < 0)
        )
        if fallback_recall_regression or fallback_false_negative_regression or fallback_low_recall:
            flags.append("local_fallback_recommended")
            recommendation = DeploymentRecommendation.ABSTAIN_TO_LOCAL_FALLBACK

        score = 100.0
        score += recall_delta_isolated * 140.0
        score -= max(0.0, fn_delta_isolated) * 8.0
        score = max(0.0, min(100.0, score))
        fallback = "Use current global model"
        if recommendation == DeploymentRecommendation.FLAG_FOR_REVIEW:
            fallback = "Operator review before site deployment"
        elif recommendation == DeploymentRecommendation.ABSTAIN_TO_LOCAL_FALLBACK:
            fallback = "Use isolated local fallback for this site"

        return SiteSafetyDecision(
            hospital_id=hospital_id,
            hospital_code=hospital_code,
            round_number=round_number,
            site_safety_score=float(score),
            deployment_recommendation=recommendation,
            fallback_recommendation=fallback,
            flags=sorted(set(flags)),
            metric_deltas=metric_deltas,
            isolated_local_metrics=dict(isolated_local_metrics),
            global_metrics=dict(current_global_metrics),
            explanation=site_safety_explanation(
                hospital_code=hospital_code,
                recommendation=recommendation,
                metric_deltas=metric_deltas,
                flags=sorted(set(flags)),
            ),
            policy_version=policy.version,
        )
