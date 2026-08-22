from __future__ import annotations

from collections import defaultdict

from backend.app.sentinel.contracts import AggregationAction
from backend.app.sentinel.contracts import SentinelClientDecision
from backend.app.sentinel.contracts import SentinelEventRecord
from backend.app.sentinel.contracts import SentinelPolicy
from backend.app.sentinel.contracts import SentinelRoundRecord
from backend.app.sentinel.contracts import SentinelUpdateEnvelope
from backend.app.sentinel.integrity_agent import IntegrityAgent
from backend.app.sentinel.policy import default_policy
from backend.app.sentinel.site_safety_agent import SiteSafetyAgent
from backend.app.sentinel.update_trust_agent import UpdateTrustAgent


class SentinelCoordinator:
    def __init__(self, *, scenario: str, policy: SentinelPolicy | None = None):
        self.scenario = scenario
        self.policy = policy or default_policy()
        self.integrity_agent = IntegrityAgent()
        self.update_trust_agent = UpdateTrustAgent()
        self.site_safety_agent = SiteSafetyAgent()
        self.history: list[SentinelClientDecision] = []
        self.rounds: dict[int, SentinelRoundRecord] = {}
        self.trust_state: dict[int, dict[str, object]] = defaultdict(
            lambda: {
                "rolling_trust_score": 100.0,
                "accepted_count": 0,
                "downweighted_count": 0,
                "quarantined_count": 0,
                "flagged_count": 0,
                "recent_signal_summary": {},
                "last_decision": "NONE",
            }
        )

    def assess_updates(
        self,
        *,
        round_number: int,
        previous_global_model_hash: str,
        envelopes: list[SentinelUpdateEnvelope],
    ) -> SentinelRoundRecord:
        events: list[SentinelEventRecord] = [
            SentinelEventRecord(
                round_number=round_number,
                hospital_id=None,
                agent_name="sentinel_coordinator",
                event_type="UPDATE_RECEIVED",
                status="COMPLETED",
                observation=f"Received {len(envelopes)} client update envelopes for Sentinel assessment.",
                decision="ASSESS_UPDATES",
                action="Route updates through integrity and trust agents.",
                explanation="Sentinel evaluates update trust before aggregation and keeps site safety separate.",
                structured_evidence={"scenario": self.scenario, "policy_version": self.policy.version},
            )
        ]
        decisions: list[SentinelClientDecision] = []
        for envelope in envelopes:
            integrity = self.integrity_agent.assess(envelope)
            events.append(
                SentinelEventRecord(
                    round_number=round_number,
                    hospital_id=envelope.hospital_id,
                    agent_name=self.integrity_agent.name,
                    event_type="INTEGRITY_ASSESSED",
                    status="COMPLETED" if integrity.passed else "FAILED",
                    observation=f"{envelope.hospital_code} submitted schema {envelope.feature_schema_version} with {envelope.sample_count} samples.",
                    decision=integrity.status,
                    action="Continue to trust assessment" if integrity.passed else "Force quarantine.",
                    explanation=integrity.explanation,
                    structured_evidence=integrity.signal_summary,
                )
            )
            if integrity.passed:
                trust = self.update_trust_agent.assess(
                    envelope,
                    peer_envelopes=envelopes,
                    historical_decisions=self.history,
                    policy=self.policy,
                )
            else:
                from backend.app.sentinel.contracts import UpdateTrustDecision

                trust = UpdateTrustDecision(
                    trust_score=0.0,
                    signal_scores={"integrity": 0.0},
                    flags=integrity.flags,
                    aggregation_action=AggregationAction.QUARANTINE,
                    aggregation_multiplier=0.0,
                    explanation=f"{envelope.hospital_code} is quarantined because hard integrity checks failed.",
                )
            effective_weight = int(round(envelope.sample_count * trust.aggregation_multiplier))
            decision = SentinelClientDecision(
                hospital_id=envelope.hospital_id,
                hospital_code=envelope.hospital_code,
                round_number=round_number,
                integrity=integrity,
                trust=trust,
                original_sample_weight=envelope.sample_count,
                effective_sample_weight=effective_weight,
                parameter_hash=envelope.parameter_hash,
                update_norm=envelope.update_norm,
                policy_version=self.policy.version,
            )
            decisions.append(decision)
            events.append(
                SentinelEventRecord(
                    round_number=round_number,
                    hospital_id=envelope.hospital_id,
                    agent_name=self.update_trust_agent.name,
                    event_type="TRUST_ASSESSED",
                    status="COMPLETED",
                    observation=f"Update norm {envelope.update_norm:.6f}; effective weight candidate {effective_weight}.",
                    decision=trust.aggregation_action.value,
                    action=f"Apply multiplier {trust.aggregation_multiplier:.2f}.",
                    explanation=trust.explanation,
                    structured_evidence={"trust_score": trust.trust_score, "signals": trust.signal_scores, "flags": trust.flags},
                )
            )
            events.append(
                SentinelEventRecord(
                    round_number=round_number,
                    hospital_id=envelope.hospital_id,
                    agent_name="sentinel_coordinator",
                    event_type="AGGREGATION_ACTION_APPLIED",
                    status="COMPLETED",
                    observation=f"Original weight {envelope.sample_count}; effective weight {effective_weight}.",
                    decision=trust.aggregation_action.value,
                    action="Exclude update" if trust.aggregation_action == AggregationAction.QUARANTINE else "Forward weighted update",
                    explanation=trust.explanation,
                    structured_evidence={
                        "original_sample_weight": envelope.sample_count,
                        "trust_multiplier": trust.aggregation_multiplier,
                        "effective_sample_weight": effective_weight,
                        "parameter_hash": envelope.parameter_hash,
                    },
                )
            )

        valid_decisions = [decision for decision in decisions if decision.effective_sample_weight > 0]
        status = "COMPLETED"
        safe_round_outcome = "AGGREGATION_ALLOWED"
        failure_reason = None
        if len(valid_decisions) < self.policy.min_valid_clients:
            status = "FAILED_SAFE"
            safe_round_outcome = "PREVIOUS_GLOBAL_MODEL_RETAINED"
            failure_reason = f"Only {len(valid_decisions)} valid clients remained after Sentinel quarantine."
        events.append(
            SentinelEventRecord(
                round_number=round_number,
                hospital_id=None,
                agent_name="sentinel_coordinator",
                event_type="AGGREGATION_DECIDED",
                status=status,
                observation=f"{len(valid_decisions)} clients remain valid for aggregation.",
                decision=safe_round_outcome,
                action="Proceed with trust-weighted aggregation" if status == "COMPLETED" else "Retain previous global model",
                explanation=f"Sentinel requires at least {self.policy.min_valid_clients} effective client updates.",
                structured_evidence={
                    "accepted": sum(1 for decision in decisions if decision.trust.aggregation_action == AggregationAction.ACCEPT),
                    "downweighted": sum(1 for decision in decisions if decision.trust.aggregation_action == AggregationAction.DOWNWEIGHT),
                    "quarantined": sum(1 for decision in decisions if decision.trust.aggregation_action == AggregationAction.QUARANTINE),
                },
            )
        )
        record = SentinelRoundRecord(
            round_number=round_number,
            policy_version=self.policy.version,
            scenario=self.scenario,
            status=status,
            previous_global_model_hash=previous_global_model_hash,
            aggregated_model_hash=previous_global_model_hash,
            safe_round_outcome=safe_round_outcome,
            failure_reason=failure_reason,
            client_decisions=decisions,
            events=events,
        )
        self.rounds[round_number] = record
        return record

    def record_aggregation_hash(self, *, round_number: int, aggregated_model_hash: str) -> None:
        record = self.rounds[round_number]
        record.aggregated_model_hash = aggregated_model_hash

    def assess_site_safety(
        self,
        *,
        round_number: int,
        round0_metrics: dict[str, dict[str, float]],
        isolated_local_metrics: dict[str, dict[str, float]],
        previous_global_metrics: dict[str, dict[str, float]] | None,
        current_global_metrics: dict[str, dict[str, float]],
        hospital_ids_by_code: dict[str, int],
    ) -> list:
        record = self.rounds[round_number]
        site_decisions = []
        for hospital_code, metrics in sorted(current_global_metrics.items()):
            decision = self.site_safety_agent.assess(
                hospital_id=hospital_ids_by_code[hospital_code],
                hospital_code=hospital_code,
                round_number=round_number,
                round0_metrics=round0_metrics[hospital_code],
                isolated_local_metrics=isolated_local_metrics[hospital_code],
                previous_global_metrics=(previous_global_metrics or {}).get(hospital_code),
                current_global_metrics=metrics,
                policy=self.policy,
            )
            site_decisions.append(decision)
            record.events.append(
                SentinelEventRecord(
                    round_number=round_number,
                    hospital_id=decision.hospital_id,
                    agent_name=self.site_safety_agent.name,
                    event_type="SITE_SAFETY_ASSESSED",
                    status="COMPLETED",
                    observation=f"Current global F1 {metrics.get('f1', 0):.4f}; recall {metrics.get('recall', 0):.4f}.",
                    decision=decision.deployment_recommendation.value,
                    action=decision.fallback_recommendation,
                    explanation=decision.explanation,
                    structured_evidence={
                        "site_safety_score": decision.site_safety_score,
                        "metric_deltas": decision.metric_deltas,
                        "flags": decision.flags,
                    },
                )
            )
            record.events.append(
                SentinelEventRecord(
                    round_number=round_number,
                    hospital_id=decision.hospital_id,
                    agent_name="sentinel_coordinator",
                    event_type="DEPLOYMENT_RECOMMENDATION_CREATED",
                    status="COMPLETED",
                    observation="Site safety and update trust were evaluated as separate decisions.",
                    decision=decision.deployment_recommendation.value,
                    action=decision.fallback_recommendation,
                    explanation=decision.explanation,
                    structured_evidence={"policy_version": decision.policy_version},
                )
            )
        record.site_assessments = site_decisions
        self._update_trust_history(record)
        return site_decisions

    def _update_trust_history(self, record: SentinelRoundRecord) -> None:
        self.history.extend(record.client_decisions)
        for decision in record.client_decisions:
            state = self.trust_state[decision.hospital_id]
            previous = float(state["rolling_trust_score"])
            state["rolling_trust_score"] = round((previous * 0.7) + (decision.trust.trust_score * 0.3), 4)
            if decision.trust.aggregation_action == AggregationAction.ACCEPT:
                state["accepted_count"] = int(state["accepted_count"]) + 1
            elif decision.trust.aggregation_action == AggregationAction.DOWNWEIGHT:
                state["downweighted_count"] = int(state["downweighted_count"]) + 1
            else:
                state["quarantined_count"] = int(state["quarantined_count"]) + 1
            if decision.trust.flags:
                state["flagged_count"] = int(state["flagged_count"]) + 1
            state["recent_signal_summary"] = decision.trust.signal_scores
            state["last_decision"] = decision.trust.aggregation_action.value
            record.events.append(
                SentinelEventRecord(
                    round_number=record.round_number,
                    hospital_id=decision.hospital_id,
                    agent_name="sentinel_coordinator",
                    event_type="TRUST_HISTORY_UPDATED",
                    status="COMPLETED",
                    observation=f"Rolling trust score now {state['rolling_trust_score']}.",
                    decision=str(state["last_decision"]),
                    action="Persist hospital trust state.",
                    explanation="Sentinel memory records accepted, downweighted, quarantined, and flagged history for future rounds.",
                    structured_evidence=dict(state),
                )
            )
