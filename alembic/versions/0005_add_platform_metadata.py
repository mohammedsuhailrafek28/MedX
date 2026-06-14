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
    op.add_column(
        "workspaces",
        sa.Column("organization_type", sa.String(length=80), nullable=False, server_default="Hospital Network"),
    )
    op.add_column(
        "healthcare_models",
        sa.Column("collaboration_type", sa.String(length=80), nullable=False, server_default="Multi Institution"),
    )
    op.alter_column("workspaces", "organization_type", server_default=None)
    op.alter_column("healthcare_models", "collaboration_type", server_default=None)


def downgrade() -> None:
    op.drop_column("healthcare_models", "collaboration_type")
    op.drop_column("workspaces", "organization_type")
