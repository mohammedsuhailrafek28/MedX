"""add platform metadata

Revision ID: 0005_add_platform_metadata
Revises: 0004_create_platform_tables
Create Date: 2026-06-14 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "0005_add_platform_metadata"
down_revision = "0004_create_platform_tables"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("workspaces") as batch_op:
        batch_op.add_column(
            sa.Column("organization_type", sa.String(length=80), nullable=False, server_default="Hospital Network")
        )
        batch_op.alter_column("organization_type", server_default=None)

    with op.batch_alter_table("healthcare_models") as batch_op:
        batch_op.add_column(
            sa.Column("collaboration_type", sa.String(length=80), nullable=False, server_default="Multi Institution")
        )
        batch_op.alter_column("collaboration_type", server_default=None)


def downgrade() -> None:
    with op.batch_alter_table("healthcare_models") as batch_op:
        batch_op.drop_column("collaboration_type")
    with op.batch_alter_table("workspaces") as batch_op:
        batch_op.drop_column("organization_type")
