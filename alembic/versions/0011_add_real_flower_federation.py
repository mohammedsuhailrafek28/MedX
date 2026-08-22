"""add real flower federation prototype"""

from alembic import op
import sqlalchemy as sa

revision = "0011_add_real_flower_federation"
down_revision = "0010_add_pharmacy_review_loop"
branch_labels = None
depends_on = None


def enum_type(*values: str, name: str, length: int) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True, validate_strings=True, length=length)


federation_experiment_status = enum_type("CREATED", "RUNNING", "COMPLETED", "FAILED", name="federation_experiment_status", length=24)
federation_round_status = enum_type("PENDING", "RUNNING", "COMPLETED", "FAILED", name="federation_round_status", length=24)
federation_client_status = enum_type("PENDING", "COMPLETED", "FAILED", name="federation_client_status", length=24)
federation_event_status = enum_type("INFO", "RUNNING", "COMPLETED", "FAILED", name="federation_event_status", length=24)


def upgrade() -> None:
    op.create_table(
        "federation_experiments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("scenario", sa.String(length=80), nullable=False),
        sa.Column("status", federation_experiment_status, nullable=False),
        sa.Column("flower_version", sa.String(length=40), nullable=False),
        sa.Column("model_type", sa.String(length=80), nullable=False),
        sa.Column("feature_schema_version", sa.String(length=40), nullable=False),
        sa.Column("configured_rounds", sa.Integer(), nullable=False),
        sa.Column("current_round", sa.Integer(), nullable=False),
        sa.Column("prototype_label", sa.Text(), nullable=False),
        sa.Column("failure_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_federation_experiments_id", "federation_experiments", ["id"])
    op.create_index("ix_federation_experiments_scenario", "federation_experiments", ["scenario"])

    op.create_table(
        "federation_rounds",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("experiment_id", sa.Integer(), sa.ForeignKey("federation_experiments.id"), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("participating_client_count", sa.Integer(), nullable=False),
        sa.Column("aggregated_metrics", sa.JSON(), nullable=False),
        sa.Column("global_parameter_hash", sa.String(length=64), nullable=False),
        sa.Column("status", federation_round_status, nullable=False),
        sa.Column("duration_seconds", sa.Float(), nullable=True),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_federation_rounds_id", "federation_rounds", ["id"])
    op.create_index("ix_federation_rounds_experiment_id", "federation_rounds", ["experiment_id"])
    op.create_index("ix_federation_rounds_round_number", "federation_rounds", ["round_number"])

    op.create_table(
        "federation_client_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("experiment_id", sa.Integer(), sa.ForeignKey("federation_experiments.id"), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("local_sample_count", sa.Integer(), nullable=False),
        sa.Column("feature_schema_version", sa.String(length=40), nullable=False),
        sa.Column("local_train_metrics", sa.JSON(), nullable=False),
        sa.Column("local_evaluation_metrics", sa.JSON(), nullable=False),
        sa.Column("class_distribution_summary", sa.JSON(), nullable=False),
        sa.Column("parameter_hash", sa.String(length=64), nullable=False),
        sa.Column("update_norm", sa.Float(), nullable=False),
        sa.Column("training_duration_seconds", sa.Float(), nullable=False),
        sa.Column("status", federation_client_status, nullable=False),
        sa.Column("failure_reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_federation_client_results_id", "federation_client_results", ["id"])
    op.create_index("ix_federation_client_results_experiment_id", "federation_client_results", ["experiment_id"])
    op.create_index("ix_federation_client_results_round_number", "federation_client_results", ["round_number"])
    op.create_index("ix_federation_client_results_hospital_id", "federation_client_results", ["hospital_id"])

    op.create_table(
        "federation_model_versions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("experiment_id", sa.Integer(), sa.ForeignKey("federation_experiments.id"), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("model_hash", sa.String(length=64), nullable=False),
        sa.Column("schema_version", sa.String(length=40), nullable=False),
        sa.Column("artifact_path", sa.String(length=260), nullable=False),
        sa.Column("evaluation_metrics", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_federation_model_versions_id", "federation_model_versions", ["id"])
    op.create_index("ix_federation_model_versions_experiment_id", "federation_model_versions", ["experiment_id"])
    op.create_index("ix_federation_model_versions_model_hash", "federation_model_versions", ["model_hash"])

    op.create_table(
        "federation_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("experiment_id", sa.Integer(), sa.ForeignKey("federation_experiments.id"), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=True),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=True),
        sa.Column("event_type", sa.String(length=80), nullable=False),
        sa.Column("status", federation_event_status, nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("detail", sa.Text(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_federation_events_id", "federation_events", ["id"])
    op.create_index("ix_federation_events_experiment_id", "federation_events", ["experiment_id"])
    op.create_index("ix_federation_events_round_number", "federation_events", ["round_number"])
    op.create_index("ix_federation_events_hospital_id", "federation_events", ["hospital_id"])
    op.create_index("ix_federation_events_event_type", "federation_events", ["event_type"])


def downgrade() -> None:
    op.drop_index("ix_federation_events_event_type", table_name="federation_events")
    op.drop_index("ix_federation_events_hospital_id", table_name="federation_events")
    op.drop_index("ix_federation_events_round_number", table_name="federation_events")
    op.drop_index("ix_federation_events_experiment_id", table_name="federation_events")
    op.drop_index("ix_federation_events_id", table_name="federation_events")
    op.drop_table("federation_events")

    op.drop_index("ix_federation_model_versions_model_hash", table_name="federation_model_versions")
    op.drop_index("ix_federation_model_versions_experiment_id", table_name="federation_model_versions")
    op.drop_index("ix_federation_model_versions_id", table_name="federation_model_versions")
    op.drop_table("federation_model_versions")

    op.drop_index("ix_federation_client_results_hospital_id", table_name="federation_client_results")
    op.drop_index("ix_federation_client_results_round_number", table_name="federation_client_results")
    op.drop_index("ix_federation_client_results_experiment_id", table_name="federation_client_results")
    op.drop_index("ix_federation_client_results_id", table_name="federation_client_results")
    op.drop_table("federation_client_results")

    op.drop_index("ix_federation_rounds_round_number", table_name="federation_rounds")
    op.drop_index("ix_federation_rounds_experiment_id", table_name="federation_rounds")
    op.drop_index("ix_federation_rounds_id", table_name="federation_rounds")
    op.drop_table("federation_rounds")

    op.drop_index("ix_federation_experiments_scenario", table_name="federation_experiments")
    op.drop_index("ix_federation_experiments_id", table_name="federation_experiments")
    op.drop_table("federation_experiments")
