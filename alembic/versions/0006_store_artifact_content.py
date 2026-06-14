"""store artifact content

Revision ID: 0006_store_artifact_content
Revises: 0005_add_platform_metadata
Create Date: 2026-06-14 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "0006_store_artifact_content"
down_revision = "0005_add_platform_metadata"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("artifacts", sa.Column("content_text", sa.Text(), nullable=False, server_default=""))
    op.alter_column("artifacts", "content_text", server_default=None)


def downgrade() -> None:
    op.drop_column("artifacts", "content_text")
