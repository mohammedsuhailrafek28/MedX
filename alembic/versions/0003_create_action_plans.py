"""create action plans table"""

from alembic import op
import sqlalchemy as sa

revision = "0003_create_action_plans"
down_revision = "0002_create_evidence_reviews"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "action_plans",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("review_id", sa.Integer(), sa.ForeignKey("evidence_reviews.id"), nullable=False),
        sa.Column("priority", sa.Integer(), nullable=False),
        sa.Column("severity", sa.String(length=40), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("recommended_action", sa.Text(), nullable=False),
        sa.Column("expected_outcome", sa.Text(), nullable=False),
    )
    op.create_index("ix_action_plans_id", "action_plans", ["id"])
    op.create_index("ix_action_plans_review_id", "action_plans", ["review_id"])


def downgrade() -> None:
    op.drop_index("ix_action_plans_review_id", table_name="action_plans")
    op.drop_index("ix_action_plans_id", table_name="action_plans")
    op.drop_table("action_plans")
