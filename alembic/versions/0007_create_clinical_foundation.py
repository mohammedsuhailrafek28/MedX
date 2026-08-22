"""create clinical foundation tables"""

from alembic import op
import sqlalchemy as sa

revision = "0007_create_clinical_foundation"
down_revision = "0006_store_artifact_content"
branch_labels = None
depends_on = None


def enum_type(*values: str, name: str, length: int) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True, validate_strings=True, length=length)


user_role = enum_type(
    "DOCTOR",
    "PHARMACIST",
    "HOSPITAL_ADMIN",
    "FEDERATION_ADMIN",
    name="user_role",
    length=32,
)
prescription_status = enum_type(
    "DRAFT",
    "UNDER_REVIEW",
    "ALERTED",
    "APPROVED",
    "OVERRIDDEN",
    "FINALISED",
    "CANCELLED",
    name="prescription_status",
    length=32,
)
alert_severity = enum_type("LOW", "MEDIUM", "HIGH", "CRITICAL", name="alert_severity", length=20)
alert_status = enum_type("OPEN", "ACCEPTED", "OVERRIDDEN", "DISMISSED", "RESOLVED", name="alert_status", length=20)
override_decision = enum_type(
    "CONTINUE_WITH_OVERRIDE",
    "MODIFY_PRESCRIPTION",
    "CANCEL_PRESCRIPTION",
    name="override_decision",
    length=40,
)
agent_event_type = enum_type(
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
agent_execution_status = enum_type(
    "PENDING",
    "RUNNING",
    "COMPLETED",
    "FAILED",
    "ABSTAINED",
    name="agent_execution_status",
    length=20,
)


def upgrade() -> None:
    op.create_table(
        "hospitals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("code", sa.String(length=40), nullable=False, unique=True),
        sa.Column("region", sa.String(length=120), nullable=False),
        sa.Column("formulary_profile", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_hospitals_id", "hospitals", ["id"])
    op.create_index("ix_hospitals_code", "hospitals", ["code"])

    op.create_table(
        "medications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("generic_name", sa.String(length=180), nullable=False, unique=True),
        sa.Column("brand_name", sa.String(length=180), nullable=False),
        sa.Column("dosage_form", sa.String(length=80), nullable=False),
        sa.Column("strength", sa.String(length=80), nullable=False),
        sa.Column("interaction_tags", sa.JSON(), nullable=False),
        sa.Column("contraindication_tags", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_medications_id", "medications", ["id"])
    op.create_index("ix_medications_generic_name", "medications", ["generic_name"])

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("email", sa.String(length=180), nullable=False, unique=True),
        sa.Column("role", user_role, nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_hospital_id", "users", ["hospital_id"])
    op.create_index("ix_users_email", "users", ["email"])

    op.create_table(
        "patients",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("medical_record_number", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("age", sa.Integer(), nullable=False),
        sa.Column("sex", sa.String(length=20), nullable=False),
        sa.Column("diagnoses", sa.JSON(), nullable=False),
        sa.Column("allergies", sa.JSON(), nullable=False),
        sa.Column("relevant_labs", sa.JSON(), nullable=False),
        sa.Column("active_medications", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("hospital_id", "medical_record_number", name="uq_patients_hospital_mrn"),
    )
    op.create_index("ix_patients_id", "patients", ["id"])
    op.create_index("ix_patients_hospital_id", "patients", ["hospital_id"])

    op.create_table(
        "prescriptions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("patient_id", sa.Integer(), sa.ForeignKey("patients.id"), nullable=False),
        sa.Column("doctor_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("status", prescription_status, nullable=False),
        sa.Column("clinical_notes", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("finalised_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_prescriptions_id", "prescriptions", ["id"])
    op.create_index("ix_prescriptions_patient_id", "prescriptions", ["patient_id"])
    op.create_index("ix_prescriptions_doctor_id", "prescriptions", ["doctor_id"])
    op.create_index("ix_prescriptions_hospital_id", "prescriptions", ["hospital_id"])

    op.create_table(
        "prescription_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("prescription_id", sa.Integer(), sa.ForeignKey("prescriptions.id"), nullable=False),
        sa.Column("medication_id", sa.Integer(), sa.ForeignKey("medications.id"), nullable=False),
        sa.Column("dose", sa.String(length=80), nullable=False),
        sa.Column("unit", sa.String(length=40), nullable=False),
        sa.Column("frequency", sa.String(length=80), nullable=False),
        sa.Column("duration", sa.String(length=80), nullable=False),
        sa.Column("route", sa.String(length=80), nullable=False),
        sa.Column("instructions", sa.Text(), nullable=False),
    )
    op.create_index("ix_prescription_items_id", "prescription_items", ["id"])
    op.create_index("ix_prescription_items_prescription_id", "prescription_items", ["prescription_id"])
    op.create_index("ix_prescription_items_medication_id", "prescription_items", ["medication_id"])

    op.create_table(
        "clinical_alerts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("prescription_id", sa.Integer(), sa.ForeignKey("prescriptions.id"), nullable=False),
        sa.Column("prescription_item_id", sa.Integer(), sa.ForeignKey("prescription_items.id"), nullable=True),
        sa.Column("alert_type", sa.String(length=120), nullable=False),
        sa.Column("severity", alert_severity, nullable=False),
        sa.Column("title", sa.String(length=180), nullable=False),
        sa.Column("technical_reason", sa.Text(), nullable=False),
        sa.Column("clinician_explanation", sa.Text(), nullable=False),
        sa.Column("recommendation", sa.String(length=120), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("decision", sa.String(length=120), nullable=True),
        sa.Column("evidence_source", sa.JSON(), nullable=False),
        sa.Column("status", alert_status, nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_clinical_alerts_id", "clinical_alerts", ["id"])
    op.create_index("ix_clinical_alerts_prescription_id", "clinical_alerts", ["prescription_id"])
    op.create_index("ix_clinical_alerts_prescription_item_id", "clinical_alerts", ["prescription_item_id"])

    op.create_table(
        "overrides",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("alert_id", sa.Integer(), sa.ForeignKey("clinical_alerts.id"), nullable=False),
        sa.Column("doctor_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("decision", override_decision, nullable=False),
        sa.Column("reason_code", sa.String(length=80), nullable=False),
        sa.Column("reason_text", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_overrides_id", "overrides", ["id"])
    op.create_index("ix_overrides_alert_id", "overrides", ["alert_id"])
    op.create_index("ix_overrides_doctor_id", "overrides", ["doctor_id"])

    op.create_table(
        "agent_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("run_id", sa.String(length=80), nullable=False),
        sa.Column("correlation_id", sa.String(length=80), nullable=False),
        sa.Column("parent_event_id", sa.Integer(), sa.ForeignKey("agent_events.id"), nullable=True),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("agent_name", sa.String(length=80), nullable=False),
        sa.Column("event_type", agent_event_type, nullable=False),
        sa.Column("execution_status", agent_execution_status, nullable=False),
        sa.Column("input_summary", sa.JSON(), nullable=False),
        sa.Column("observation", sa.Text(), nullable=False),
        sa.Column("decision", sa.Text(), nullable=False),
        sa.Column("action", sa.Text(), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("evidence_references", sa.JSON(), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_agent_events_id", "agent_events", ["id"])
    op.create_index("ix_agent_events_run_id", "agent_events", ["run_id"])
    op.create_index("ix_agent_events_correlation_id", "agent_events", ["correlation_id"])
    op.create_index("ix_agent_events_parent_event_id", "agent_events", ["parent_event_id"])
    op.create_index("ix_agent_events_hospital_id", "agent_events", ["hospital_id"])


def downgrade() -> None:
    op.drop_index("ix_agent_events_hospital_id", table_name="agent_events")
    op.drop_index("ix_agent_events_parent_event_id", table_name="agent_events")
    op.drop_index("ix_agent_events_correlation_id", table_name="agent_events")
    op.drop_index("ix_agent_events_run_id", table_name="agent_events")
    op.drop_index("ix_agent_events_id", table_name="agent_events")
    op.drop_table("agent_events")

    op.drop_index("ix_overrides_doctor_id", table_name="overrides")
    op.drop_index("ix_overrides_alert_id", table_name="overrides")
    op.drop_index("ix_overrides_id", table_name="overrides")
    op.drop_table("overrides")

    op.drop_index("ix_clinical_alerts_prescription_item_id", table_name="clinical_alerts")
    op.drop_index("ix_clinical_alerts_prescription_id", table_name="clinical_alerts")
    op.drop_index("ix_clinical_alerts_id", table_name="clinical_alerts")
    op.drop_table("clinical_alerts")

    op.drop_index("ix_prescription_items_medication_id", table_name="prescription_items")
    op.drop_index("ix_prescription_items_prescription_id", table_name="prescription_items")
    op.drop_index("ix_prescription_items_id", table_name="prescription_items")
    op.drop_table("prescription_items")

    op.drop_index("ix_prescriptions_hospital_id", table_name="prescriptions")
    op.drop_index("ix_prescriptions_doctor_id", table_name="prescriptions")
    op.drop_index("ix_prescriptions_patient_id", table_name="prescriptions")
    op.drop_index("ix_prescriptions_id", table_name="prescriptions")
    op.drop_table("prescriptions")

    op.drop_index("ix_patients_hospital_id", table_name="patients")
    op.drop_index("ix_patients_id", table_name="patients")
    op.drop_table("patients")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_index("ix_users_hospital_id", table_name="users")
    op.drop_index("ix_users_id", table_name="users")
    op.drop_table("users")

    op.drop_index("ix_medications_generic_name", table_name="medications")
    op.drop_index("ix_medications_id", table_name="medications")
    op.drop_table("medications")

    op.drop_index("ix_hospitals_code", table_name="hospitals")
    op.drop_index("ix_hospitals_id", table_name="hospitals")
    op.drop_table("hospitals")
