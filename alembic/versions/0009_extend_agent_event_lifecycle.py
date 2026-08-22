"""extend agent event lifecycle for deterministic orchestration"""

from alembic import op
import sqlalchemy as sa

revision = "0009_extend_agent_event_lifecycle"
down_revision = "0008_add_clinical_workflow_metadata"
branch_labels = None
depends_on = None


def enum_type(*values: str, name: str, length: int) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True, validate_strings=True, length=length)


old_agent_event_type = enum_type(
    "PRESCRIPTION_SUBMITTED",
    "CONTEXT_ASSESSMENT_STARTED",
    "CONTEXT_ASSESSMENT_COMPLETED",
    "SAFETY_ASSESSMENT_STARTED",
    "SAFETY_ASSESSMENT_COMPLETED",
    "LEARNING_SIGNAL_RETRIEVED",
    "EXPLAINABILITY_GENERATED",
    "ALERT_DELIVERED",
    "REQUEST_INFORMATION",
    "ABSTAIN_AND_REFER",
    name="agent_event_type",
    length=48,
)

new_agent_event_type = enum_type(
    "PRESCRIPTION_SUBMITTED",
    "ORCHESTRATION_STARTED",
    "INITIAL_SAFETY_ASSESSMENT_COMPLETED",
    "CONTEXT_ASSESSMENT_STARTED",
    "CONTEXT_ASSESSMENT_COMPLETED",
    "SAFETY_ASSESSMENT_STARTED",
    "SAFETY_ASSESSMENT_COMPLETED",
    "LEARNING_SIGNAL_RETRIEVED",
    "FEDERATED_EVIDENCE_RETRIEVED",
    "FINAL_SAFETY_ASSESSMENT_COMPLETED",
    "EXPLAINABILITY_GENERATED",
    "ALERT_DELIVERED",
    "ORCHESTRATION_COMPLETED",
    "REQUEST_INFORMATION",
    "ABSTAIN_AND_REFER",
    name="agent_event_type",
    length=48,
)

old_agent_execution_status = enum_type(
    "PENDING",
    "RUNNING",
    "COMPLETED",
    "FAILED",
    "ABSTAINED",
    name="agent_execution_status",
    length=20,
)

new_agent_execution_status = enum_type(
    "PENDING",
    "RUNNING",
    "COMPLETED",
    "FAILED",
    "ABSTAINED",
    "SKIPPED",
    "TIMED_OUT",
    name="agent_execution_status",
    length=20,
)


def upgrade() -> None:
    with op.batch_alter_table("agent_events", recreate="always") as batch_op:
        batch_op.alter_column("event_type", existing_type=old_agent_event_type, type_=new_agent_event_type)
        batch_op.alter_column(
            "execution_status",
            existing_type=old_agent_execution_status,
            type_=new_agent_execution_status,
        )


def downgrade() -> None:
    with op.batch_alter_table("agent_events", recreate="always") as batch_op:
        batch_op.alter_column("event_type", existing_type=new_agent_event_type, type_=old_agent_event_type)
        batch_op.alter_column(
            "execution_status",
            existing_type=new_agent_execution_status,
            type_=old_agent_execution_status,
        )
