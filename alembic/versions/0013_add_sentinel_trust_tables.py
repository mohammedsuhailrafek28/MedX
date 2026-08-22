"""add sentinel trust tables"""

from alembic import op
import sqlalchemy as sa

revision = "0013_add_sentinel_trust_tables"
down_revision = "0012_add_federation_reproducibility_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sentinel_runs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("experiment_id", sa.Integer(), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("policy_version", sa.String(length=80), nullable=False),
        sa.Column("scenario", sa.String(length=80), nullable=False),
        sa.Column("status", sa.Enum("RUNNING", "COMPLETED", "FAILED_SAFE", "FAILED", name="sentinelrunstatus", native_enum=False, length=24), nullable=False),
        sa.Column("previous_global_model_hash", sa.String(length=64), nullable=False),
        sa.Column("aggregated_model_hash", sa.String(length=64), nullable=False),
        sa.Column("safe_round_outcome", sa.String(length=80), nullable=False),
        sa.Column("failure_reason", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["experiment_id"], ["federation_experiments.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sentinel_runs_id"), "sentinel_runs", ["id"], unique=False)
    op.create_index(op.f("ix_sentinel_runs_experiment_id"), "sentinel_runs", ["experiment_id"], unique=False)
    op.create_index(op.f("ix_sentinel_runs_round_number"), "sentinel_runs", ["round_number"], unique=False)
    op.create_index(op.f("ix_sentinel_runs_policy_version"), "sentinel_runs", ["policy_version"], unique=False)
    op.create_index(op.f("ix_sentinel_runs_scenario"), "sentinel_runs", ["scenario"], unique=False)

    op.create_table(
        "sentinel_client_assessments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("run_id", sa.Integer(), nullable=False),
        sa.Column("experiment_id", sa.Integer(), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("hospital_id", sa.Integer(), nullable=False),
        sa.Column("integrity_status", sa.String(length=40), nullable=False),
        sa.Column("update_trust_score", sa.Float(), nullable=False),
        sa.Column("aggregation_action", sa.Enum("ACCEPT", "DOWNWEIGHT", "QUARANTINE", name="sentinelaggregationaction", native_enum=False, length=24), nullable=False),
        sa.Column("original_sample_weight", sa.Integer(), nullable=False),
        sa.Column("trust_multiplier", sa.Float(), nullable=False),
        sa.Column("effective_aggregation_weight", sa.Integer(), nullable=False),
        sa.Column("signal_summaries", sa.JSON(), nullable=False),
        sa.Column("flags", sa.JSON(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("parameter_hash", sa.String(length=64), nullable=False),
        sa.Column("update_norm", sa.Float(), nullable=False),
        sa.Column("policy_version", sa.String(length=80), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["experiment_id"], ["federation_experiments.id"]),
        sa.ForeignKeyConstraint(["hospital_id"], ["hospitals.id"]),
        sa.ForeignKeyConstraint(["run_id"], ["sentinel_runs.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sentinel_client_assessments_id"), "sentinel_client_assessments", ["id"], unique=False)
    op.create_index(op.f("ix_sentinel_client_assessments_run_id"), "sentinel_client_assessments", ["run_id"], unique=False)
    op.create_index(op.f("ix_sentinel_client_assessments_experiment_id"), "sentinel_client_assessments", ["experiment_id"], unique=False)
    op.create_index(op.f("ix_sentinel_client_assessments_round_number"), "sentinel_client_assessments", ["round_number"], unique=False)
    op.create_index(op.f("ix_sentinel_client_assessments_hospital_id"), "sentinel_client_assessments", ["hospital_id"], unique=False)

    op.create_table(
        "sentinel_site_assessments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("run_id", sa.Integer(), nullable=False),
        sa.Column("experiment_id", sa.Integer(), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("hospital_id", sa.Integer(), nullable=False),
        sa.Column("site_safety_score", sa.Float(), nullable=False),
        sa.Column("isolated_local_metrics", sa.JSON(), nullable=False),
        sa.Column("global_metrics", sa.JSON(), nullable=False),
        sa.Column("metric_deltas", sa.JSON(), nullable=False),
        sa.Column("false_negative_delta", sa.Float(), nullable=False),
        sa.Column("deployment_recommendation", sa.Enum("ALLOW", "FLAG_FOR_REVIEW", "ABSTAIN_TO_LOCAL_FALLBACK", name="sentineldeploymentrecommendation", native_enum=False, length=32), nullable=False),
        sa.Column("fallback_recommendation", sa.Text(), nullable=False),
        sa.Column("flags", sa.JSON(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("policy_version", sa.String(length=80), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["experiment_id"], ["federation_experiments.id"]),
        sa.ForeignKeyConstraint(["hospital_id"], ["hospitals.id"]),
        sa.ForeignKeyConstraint(["run_id"], ["sentinel_runs.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sentinel_site_assessments_id"), "sentinel_site_assessments", ["id"], unique=False)
    op.create_index(op.f("ix_sentinel_site_assessments_run_id"), "sentinel_site_assessments", ["run_id"], unique=False)
    op.create_index(op.f("ix_sentinel_site_assessments_experiment_id"), "sentinel_site_assessments", ["experiment_id"], unique=False)
    op.create_index(op.f("ix_sentinel_site_assessments_round_number"), "sentinel_site_assessments", ["round_number"], unique=False)
    op.create_index(op.f("ix_sentinel_site_assessments_hospital_id"), "sentinel_site_assessments", ["hospital_id"], unique=False)

    op.create_table(
        "hospital_trust_states",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("hospital_id", sa.Integer(), nullable=False),
        sa.Column("rolling_trust_score", sa.Float(), nullable=False),
        sa.Column("accepted_count", sa.Integer(), nullable=False),
        sa.Column("downweighted_count", sa.Integer(), nullable=False),
        sa.Column("quarantined_count", sa.Integer(), nullable=False),
        sa.Column("flagged_count", sa.Integer(), nullable=False),
        sa.Column("recent_signal_summary", sa.JSON(), nullable=False),
        sa.Column("last_decision", sa.String(length=40), nullable=False),
        sa.Column("policy_version", sa.String(length=80), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["hospital_id"], ["hospitals.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("hospital_id"),
    )
    op.create_index(op.f("ix_hospital_trust_states_id"), "hospital_trust_states", ["id"], unique=False)
    op.create_index(op.f("ix_hospital_trust_states_hospital_id"), "hospital_trust_states", ["hospital_id"], unique=False)

    op.create_table(
        "sentinel_events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("run_id", sa.Integer(), nullable=False),
        sa.Column("experiment_id", sa.Integer(), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=True),
        sa.Column("hospital_id", sa.Integer(), nullable=True),
        sa.Column("parent_event_id", sa.Integer(), nullable=True),
        sa.Column("agent_name", sa.String(length=80), nullable=False),
        sa.Column("event_type", sa.String(length=80), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("observation", sa.Text(), nullable=False),
        sa.Column("decision", sa.Text(), nullable=False),
        sa.Column("action", sa.Text(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("structured_evidence", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["experiment_id"], ["federation_experiments.id"]),
        sa.ForeignKeyConstraint(["hospital_id"], ["hospitals.id"]),
        sa.ForeignKeyConstraint(["parent_event_id"], ["sentinel_events.id"]),
        sa.ForeignKeyConstraint(["run_id"], ["sentinel_runs.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sentinel_events_id"), "sentinel_events", ["id"], unique=False)
    op.create_index(op.f("ix_sentinel_events_run_id"), "sentinel_events", ["run_id"], unique=False)
    op.create_index(op.f("ix_sentinel_events_experiment_id"), "sentinel_events", ["experiment_id"], unique=False)
    op.create_index(op.f("ix_sentinel_events_round_number"), "sentinel_events", ["round_number"], unique=False)
    op.create_index(op.f("ix_sentinel_events_hospital_id"), "sentinel_events", ["hospital_id"], unique=False)
    op.create_index(op.f("ix_sentinel_events_agent_name"), "sentinel_events", ["agent_name"], unique=False)
    op.create_index(op.f("ix_sentinel_events_event_type"), "sentinel_events", ["event_type"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_sentinel_events_event_type"), table_name="sentinel_events")
    op.drop_index(op.f("ix_sentinel_events_agent_name"), table_name="sentinel_events")
    op.drop_index(op.f("ix_sentinel_events_hospital_id"), table_name="sentinel_events")
    op.drop_index(op.f("ix_sentinel_events_round_number"), table_name="sentinel_events")
    op.drop_index(op.f("ix_sentinel_events_experiment_id"), table_name="sentinel_events")
    op.drop_index(op.f("ix_sentinel_events_run_id"), table_name="sentinel_events")
    op.drop_index(op.f("ix_sentinel_events_id"), table_name="sentinel_events")
    op.drop_table("sentinel_events")
    op.drop_index(op.f("ix_hospital_trust_states_hospital_id"), table_name="hospital_trust_states")
    op.drop_index(op.f("ix_hospital_trust_states_id"), table_name="hospital_trust_states")
    op.drop_table("hospital_trust_states")
    op.drop_index(op.f("ix_sentinel_site_assessments_hospital_id"), table_name="sentinel_site_assessments")
    op.drop_index(op.f("ix_sentinel_site_assessments_round_number"), table_name="sentinel_site_assessments")
    op.drop_index(op.f("ix_sentinel_site_assessments_experiment_id"), table_name="sentinel_site_assessments")
    op.drop_index(op.f("ix_sentinel_site_assessments_run_id"), table_name="sentinel_site_assessments")
    op.drop_index(op.f("ix_sentinel_site_assessments_id"), table_name="sentinel_site_assessments")
    op.drop_table("sentinel_site_assessments")
    op.drop_index(op.f("ix_sentinel_client_assessments_hospital_id"), table_name="sentinel_client_assessments")
    op.drop_index(op.f("ix_sentinel_client_assessments_round_number"), table_name="sentinel_client_assessments")
    op.drop_index(op.f("ix_sentinel_client_assessments_experiment_id"), table_name="sentinel_client_assessments")
    op.drop_index(op.f("ix_sentinel_client_assessments_run_id"), table_name="sentinel_client_assessments")
    op.drop_index(op.f("ix_sentinel_client_assessments_id"), table_name="sentinel_client_assessments")
    op.drop_table("sentinel_client_assessments")
    op.drop_index(op.f("ix_sentinel_runs_scenario"), table_name="sentinel_runs")
    op.drop_index(op.f("ix_sentinel_runs_policy_version"), table_name="sentinel_runs")
    op.drop_index(op.f("ix_sentinel_runs_round_number"), table_name="sentinel_runs")
    op.drop_index(op.f("ix_sentinel_runs_experiment_id"), table_name="sentinel_runs")
    op.drop_index(op.f("ix_sentinel_runs_id"), table_name="sentinel_runs")
    op.drop_table("sentinel_runs")
