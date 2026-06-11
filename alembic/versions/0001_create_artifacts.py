"""create artifacts table"""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision = "0001_create_artifacts"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "artifacts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("artifact_type", sa.String(length=32), nullable=False),
        sa.Column("source", sa.String(length=120), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(), nullable=False),
        sa.Column("file_path", sa.String(length=500), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
    )
    op.create_index("ix_artifacts_id", "artifacts", ["id"])


def downgrade() -> None:
    op.drop_index("ix_artifacts_id", table_name="artifacts")
    op.drop_table("artifacts")
