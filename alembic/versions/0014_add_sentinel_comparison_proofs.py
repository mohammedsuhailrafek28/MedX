"""add sentinel comparison proofs"""

from alembic import op
import sqlalchemy as sa

revision = "0014_add_sentinel_comparison_proofs"
down_revision = "0013_add_sentinel_trust_tables"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sentinel_comparison_proofs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("scenario", sa.String(length=80), nullable=False),
        sa.Column("deterministic_seed", sa.Integer(), nullable=False),
        sa.Column("round_count", sa.Integer(), nullable=False),
        sa.Column("dataset_manifest_hash", sa.String(length=260), nullable=False),
        sa.Column("feature_schema_version", sa.String(length=40), nullable=False),
        sa.Column("model_type", sa.String(length=80), nullable=False),
        sa.Column("baseline_experiment_id", sa.Integer(), nullable=False),
        sa.Column("sentinel_experiment_id", sa.Integer(), nullable=False),
        sa.Column("sentinel_run_id", sa.Integer(), nullable=False),
        sa.Column("baseline_model_hash", sa.String(length=64), nullable=False),
        sa.Column("protected_model_hash", sa.String(length=64), nullable=False),
        sa.Column("baseline_metrics", sa.JSON(), nullable=False),
        sa.Column("sentinel_metrics", sa.JSON(), nullable=False),
        sa.Column("client_actions", sa.JSON(), nullable=False),
        sa.Column("site_recommendations", sa.JSON(), nullable=False),
        sa.Column("verification_status", sa.Enum("VERIFIED", "UNVERIFIED", "FAILED", name="sentinelproofverificationstatus", native_enum=False, length=24), nullable=False),
        sa.Column("verification_summary", sa.JSON(), nullable=False),
        sa.Column("limitations", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["baseline_experiment_id"], ["federation_experiments.id"]),
        sa.ForeignKeyConstraint(["sentinel_experiment_id"], ["federation_experiments.id"]),
        sa.ForeignKeyConstraint(["sentinel_run_id"], ["sentinel_runs.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_sentinel_comparison_proofs_id"), "sentinel_comparison_proofs", ["id"], unique=False)
    op.create_index(op.f("ix_sentinel_comparison_proofs_scenario"), "sentinel_comparison_proofs", ["scenario"], unique=False)
    op.create_index(op.f("ix_sentinel_comparison_proofs_deterministic_seed"), "sentinel_comparison_proofs", ["deterministic_seed"], unique=False)
    op.create_index(op.f("ix_sentinel_comparison_proofs_dataset_manifest_hash"), "sentinel_comparison_proofs", ["dataset_manifest_hash"], unique=False)
    op.create_index(op.f("ix_sentinel_comparison_proofs_baseline_experiment_id"), "sentinel_comparison_proofs", ["baseline_experiment_id"], unique=False)
    op.create_index(op.f("ix_sentinel_comparison_proofs_sentinel_experiment_id"), "sentinel_comparison_proofs", ["sentinel_experiment_id"], unique=False)
    op.create_index(op.f("ix_sentinel_comparison_proofs_sentinel_run_id"), "sentinel_comparison_proofs", ["sentinel_run_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_sentinel_comparison_proofs_sentinel_run_id"), table_name="sentinel_comparison_proofs")
    op.drop_index(op.f("ix_sentinel_comparison_proofs_sentinel_experiment_id"), table_name="sentinel_comparison_proofs")
    op.drop_index(op.f("ix_sentinel_comparison_proofs_baseline_experiment_id"), table_name="sentinel_comparison_proofs")
    op.drop_index(op.f("ix_sentinel_comparison_proofs_dataset_manifest_hash"), table_name="sentinel_comparison_proofs")
    op.drop_index(op.f("ix_sentinel_comparison_proofs_deterministic_seed"), table_name="sentinel_comparison_proofs")
    op.drop_index(op.f("ix_sentinel_comparison_proofs_scenario"), table_name="sentinel_comparison_proofs")
    op.drop_index(op.f("ix_sentinel_comparison_proofs_id"), table_name="sentinel_comparison_proofs")
    op.drop_table("sentinel_comparison_proofs")
