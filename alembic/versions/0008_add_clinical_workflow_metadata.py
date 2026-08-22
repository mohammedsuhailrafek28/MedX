"""add clinical workflow metadata"""

from alembic import op
import sqlalchemy as sa


revision = "0008_add_clinical_workflow_metadata"
down_revision = "0007_create_clinical_foundation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("prescriptions") as batch_op:
        batch_op.add_column(sa.Column("last_review_signature", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("last_review_run_id", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("last_reviewed_at", sa.DateTime(), nullable=True))
        batch_op.create_index("ix_prescriptions_last_review_signature", ["last_review_signature"], unique=False)
        batch_op.create_index("ix_prescriptions_last_review_run_id", ["last_review_run_id"], unique=False)

    with op.batch_alter_table("clinical_alerts") as batch_op:
        batch_op.add_column(sa.Column("review_run_id", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("is_blocking", sa.Boolean(), nullable=False, server_default=sa.true()))
        batch_op.create_index("ix_clinical_alerts_review_run_id", ["review_run_id"], unique=False)
        batch_op.alter_column("is_blocking", server_default=None)

    with op.batch_alter_table("agent_events") as batch_op:
        batch_op.add_column(sa.Column("prescription_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("review_signature", sa.String(length=64), nullable=True))
        batch_op.create_foreign_key("fk_agent_events_prescription_id", "prescriptions", ["prescription_id"], ["id"])
        batch_op.create_index("ix_agent_events_prescription_id", ["prescription_id"], unique=False)
        batch_op.create_index("ix_agent_events_review_signature", ["review_signature"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("agent_events") as batch_op:
        batch_op.drop_index("ix_agent_events_review_signature")
        batch_op.drop_index("ix_agent_events_prescription_id")
        batch_op.drop_constraint("fk_agent_events_prescription_id", type_="foreignkey")
        batch_op.drop_column("review_signature")
        batch_op.drop_column("prescription_id")

    with op.batch_alter_table("clinical_alerts") as batch_op:
        batch_op.drop_index("ix_clinical_alerts_review_run_id")
        batch_op.drop_column("is_blocking")
        batch_op.drop_column("review_run_id")

    with op.batch_alter_table("prescriptions") as batch_op:
        batch_op.drop_index("ix_prescriptions_last_review_run_id")
        batch_op.drop_index("ix_prescriptions_last_review_signature")
        batch_op.drop_column("last_reviewed_at")
        batch_op.drop_column("last_review_run_id")
        batch_op.drop_column("last_review_signature")
