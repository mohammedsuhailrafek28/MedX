"""create platform tables"""

from alembic import op
import sqlalchemy as sa

revision = "0004_create_platform_tables"
down_revision = "0003_create_action_plans"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "workspaces",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=120), nullable=False, unique=True),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=60), nullable=False),
        sa.Column("privacy_status", sa.String(length=120), nullable=False),
        sa.Column("evidence_count", sa.Integer(), nullable=False),
        sa.Column("model_count", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_workspaces_id", "workspaces", ["id"])
    op.create_index("ix_workspaces_slug", "workspaces", ["slug"])

    op.create_table(
        "healthcare_models",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=140), nullable=False, unique=True),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("version", sa.String(length=40), nullable=False),
        sa.Column("modality", sa.String(length=80), nullable=False),
        sa.Column("workspace_id", sa.Integer(), sa.ForeignKey("workspaces.id"), nullable=False),
        sa.Column("status", sa.String(length=60), nullable=False),
        sa.Column("evidence_status", sa.String(length=80), nullable=False),
        sa.Column("explainability_status", sa.String(length=80), nullable=False),
        sa.Column("privacy_status", sa.String(length=120), nullable=False),
        sa.Column("monitoring_status", sa.String(length=80), nullable=False),
        sa.Column("confidence", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_healthcare_models_id", "healthcare_models", ["id"])
    op.create_index("ix_healthcare_models_slug", "healthcare_models", ["slug"])
    op.create_index("ix_healthcare_models_workspace_id", "healthcare_models", ["workspace_id"])

    op.create_table(
        "audit_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_type", sa.String(length=80), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_audit_events_id", "audit_events", ["id"])


def downgrade() -> None:
    op.drop_index("ix_audit_events_id", table_name="audit_events")
    op.drop_table("audit_events")
    op.drop_index("ix_healthcare_models_workspace_id", table_name="healthcare_models")
    op.drop_index("ix_healthcare_models_slug", table_name="healthcare_models")
    op.drop_index("ix_healthcare_models_id", table_name="healthcare_models")
    op.drop_table("healthcare_models")
    op.drop_index("ix_workspaces_slug", table_name="workspaces")
    op.drop_index("ix_workspaces_id", table_name="workspaces")
    op.drop_table("workspaces")
