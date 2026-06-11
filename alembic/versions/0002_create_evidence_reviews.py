"""create evidence reviews table"""

from alembic import op
import sqlalchemy as sa

revision = "0002_create_evidence_reviews"
down_revision = "0001_create_artifacts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "evidence_reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("artifact_id", sa.Integer(), sa.ForeignKey("artifacts.id"), nullable=False),
        sa.Column("evidence_strength", sa.String(length=40), nullable=False),
        sa.Column("privacy_status", sa.String(length=40), nullable=False),
        sa.Column("explainability_status", sa.String(length=40), nullable=False),
        sa.Column("calibration_status", sa.String(length=40), nullable=False),
        sa.Column("clinical_validation_status", sa.String(length=80), nullable=False),
        sa.Column("deployment_readiness", sa.String(length=80), nullable=False),
        sa.Column("recommendation", sa.Text(), nullable=False),
        sa.Column("confidence", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_evidence_reviews_id", "evidence_reviews", ["id"])
    op.create_index("ix_evidence_reviews_artifact_id", "evidence_reviews", ["artifact_id"])


def downgrade() -> None:
    op.drop_index("ix_evidence_reviews_artifact_id", table_name="evidence_reviews")
    op.drop_index("ix_evidence_reviews_id", table_name="evidence_reviews")
    op.drop_table("evidence_reviews")
