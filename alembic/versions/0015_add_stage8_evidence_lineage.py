"""add stage 8 evidence lineage

Revision ID: 0015_add_stage8_evidence_lineage
Revises: 0014_add_sentinel_comparison_proofs
Create Date: 2026-08-12 00:00:00.000000
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "0015_add_stage8_evidence_lineage"
down_revision = "0014_add_sentinel_comparison_proofs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "stage8_evidence_lineage",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("evidence_id", sa.Integer(), nullable=False),
        sa.Column("near_miss_id", sa.Integer(), nullable=True),
        sa.Column("hospital_id", sa.Integer(), nullable=False),
        sa.Column("state", sa.String(length=40), nullable=False, server_default="RECORDED_LOCAL"),
        sa.Column("dataset_manifest_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.Column("federation_experiment_id", sa.Integer(), nullable=True),
        sa.Column("client_result_id", sa.Integer(), nullable=True),
        sa.Column("model_version_id", sa.Integer(), nullable=True),
        sa.Column("model_weights_hash", sa.String(length=64), nullable=False, server_default=""),
        sa.Column("audit_correlation_id", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("privacy_label", sa.String(length=180), nullable=False, server_default="Hospital-local prototype evidence"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["client_result_id"], ["federation_client_results.id"]),
        sa.ForeignKeyConstraint(["evidence_id"], ["local_learning_evidence.id"]),
        sa.ForeignKeyConstraint(["federation_experiment_id"], ["federation_experiments.id"]),
        sa.ForeignKeyConstraint(["hospital_id"], ["hospitals.id"]),
        sa.ForeignKeyConstraint(["model_version_id"], ["federation_model_versions.id"]),
        sa.ForeignKeyConstraint(["near_miss_id"], ["near_misses.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("evidence_id", name="uq_stage8_lineage_evidence_id"),
    )
    op.create_index(op.f("ix_stage8_evidence_lineage_id"), "stage8_evidence_lineage", ["id"], unique=False)
    op.create_index(op.f("ix_stage8_evidence_lineage_evidence_id"), "stage8_evidence_lineage", ["evidence_id"], unique=True)
    op.create_index(op.f("ix_stage8_evidence_lineage_near_miss_id"), "stage8_evidence_lineage", ["near_miss_id"], unique=False)
    op.create_index(op.f("ix_stage8_evidence_lineage_hospital_id"), "stage8_evidence_lineage", ["hospital_id"], unique=False)
    op.create_index(
        op.f("ix_stage8_evidence_lineage_federation_experiment_id"),
        "stage8_evidence_lineage",
        ["federation_experiment_id"],
        unique=False,
    )
    op.create_index(op.f("ix_stage8_evidence_lineage_client_result_id"), "stage8_evidence_lineage", ["client_result_id"], unique=False)
    op.create_index(op.f("ix_stage8_evidence_lineage_model_version_id"), "stage8_evidence_lineage", ["model_version_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_stage8_evidence_lineage_model_version_id"), table_name="stage8_evidence_lineage")
    op.drop_index(op.f("ix_stage8_evidence_lineage_client_result_id"), table_name="stage8_evidence_lineage")
    op.drop_index(op.f("ix_stage8_evidence_lineage_federation_experiment_id"), table_name="stage8_evidence_lineage")
    op.drop_index(op.f("ix_stage8_evidence_lineage_hospital_id"), table_name="stage8_evidence_lineage")
    op.drop_index(op.f("ix_stage8_evidence_lineage_near_miss_id"), table_name="stage8_evidence_lineage")
    op.drop_index(op.f("ix_stage8_evidence_lineage_evidence_id"), table_name="stage8_evidence_lineage")
    op.drop_index(op.f("ix_stage8_evidence_lineage_id"), table_name="stage8_evidence_lineage")
    op.drop_table("stage8_evidence_lineage")
