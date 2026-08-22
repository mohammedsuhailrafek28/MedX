"""add federation reproducibility fields"""

from alembic import op
import sqlalchemy as sa

revision = "0012_add_federation_reproducibility_fields"
down_revision = "0011_add_real_flower_federation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("federation_experiments") as batch_op:
        batch_op.add_column(sa.Column("deterministic_seed", sa.Integer(), nullable=False, server_default="20260807"))
        batch_op.add_column(sa.Column("dataset_manifest_hash", sa.String(length=64), nullable=False, server_default=""))

    with op.batch_alter_table("federation_rounds") as batch_op:
        batch_op.add_column(sa.Column("model_weights_hash", sa.String(length=64), nullable=False, server_default=""))
        batch_op.add_column(sa.Column("artifact_hash", sa.String(length=64), nullable=False, server_default=""))

    with op.batch_alter_table("federation_client_results") as batch_op:
        batch_op.add_column(sa.Column("workflow_derived_count", sa.Integer(), nullable=False, server_default="0"))
        batch_op.add_column(sa.Column("synthetic_count", sa.Integer(), nullable=False, server_default="0"))
        batch_op.add_column(sa.Column("positive_rate", sa.Float(), nullable=False, server_default="0"))
        batch_op.add_column(sa.Column("missing_evidence_rate", sa.Float(), nullable=False, server_default="0"))
        batch_op.add_column(sa.Column("evaluated_sample_count", sa.Integer(), nullable=False, server_default="0"))
        batch_op.add_column(sa.Column("dataset_manifest_hash", sa.String(length=64), nullable=False, server_default=""))

    with op.batch_alter_table("federation_model_versions") as batch_op:
        batch_op.add_column(sa.Column("model_weights_hash", sa.String(length=64), nullable=False, server_default=""))
        batch_op.add_column(sa.Column("artifact_hash", sa.String(length=64), nullable=False, server_default=""))


def downgrade() -> None:
    with op.batch_alter_table("federation_model_versions") as batch_op:
        batch_op.drop_column("artifact_hash")
        batch_op.drop_column("model_weights_hash")

    with op.batch_alter_table("federation_client_results") as batch_op:
        batch_op.drop_column("dataset_manifest_hash")
        batch_op.drop_column("evaluated_sample_count")
        batch_op.drop_column("missing_evidence_rate")
        batch_op.drop_column("positive_rate")
        batch_op.drop_column("synthetic_count")
        batch_op.drop_column("workflow_derived_count")

    with op.batch_alter_table("federation_rounds") as batch_op:
        batch_op.drop_column("artifact_hash")
        batch_op.drop_column("model_weights_hash")

    with op.batch_alter_table("federation_experiments") as batch_op:
        batch_op.drop_column("dataset_manifest_hash")
        batch_op.drop_column("deterministic_seed")
