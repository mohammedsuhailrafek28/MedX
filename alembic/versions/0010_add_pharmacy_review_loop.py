"""add pharmacy review loop"""

from alembic import op
import sqlalchemy as sa

revision = "0010_add_pharmacy_review_loop"
down_revision = "0009_extend_agent_event_lifecycle"
branch_labels = None
depends_on = None


def enum_type(*values: str, name: str, length: int) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, create_constraint=True, validate_strings=True, length=length)


old_prescription_status = enum_type(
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

new_prescription_status = enum_type(
    "DRAFT",
    "UNDER_REVIEW",
    "ALERTED",
    "APPROVED",
    "OVERRIDDEN",
    "FINALISED",
    "PHARMACY_REVIEW",
    "PHARMACY_HELD",
    "MODIFICATION_REQUESTED",
    "READY_TO_DISPENSE",
    "DISPENSED",
    "CANCELLED",
    name="prescription_status",
    length=32,
)

old_agent_event_type = enum_type(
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
    "PHARMACY_REVIEW_CREATED",
    "PHARMACY_REVIEW_STARTED",
    "PHARMACY_REVIEW_APPROVED",
    "PHARMACY_REVIEW_HELD",
    "MODIFICATION_REQUESTED",
    "PHARMACIST_INTERVENTION_RECORDED",
    "NEAR_MISS_RECORDED",
    "PRESCRIPTION_READY_TO_DISPENSE",
    "PRESCRIPTION_DISPENSED",
    "LOCAL_LEARNING_EVIDENCE_CREATED",
    "PHARMACY_REVIEW_FAILED",
    "REQUEST_INFORMATION",
    "ABSTAIN_AND_REFER",
    name="agent_event_type",
    length=48,
)

pharmacist_review_status = enum_type(
    "CREATED",
    "ACTIVE",
    "APPROVED",
    "HELD",
    "MODIFICATION_REQUESTED",
    "READY_TO_DISPENSE",
    "DISPENSED",
    "FAILED",
    name="pharmacist_review_status",
    length=32,
)

pharmacist_decision = enum_type(
    "APPROVE",
    "HOLD",
    "REQUEST_MODIFICATION",
    "REJECT",
    "DISPENSE",
    "READY_TO_DISPENSE",
    name="pharmacist_decision",
    length=32,
)

intervention_type = enum_type(
    "DOSE_CORRECTION",
    "DRUG_INTERACTION",
    "ALLERGY_RISK",
    "DUPLICATE_THERAPY",
    "CONTRAINDICATION",
    "RENAL_ADJUSTMENT",
    "HEPATIC_ADJUSTMENT",
    "FORMULARY_SUBSTITUTION",
    "MISSING_INFORMATION",
    "OTHER",
    name="intervention_type",
    length=40,
)

near_miss_detection_source = enum_type(
    "DOCTOR_ALERT",
    "PHARMACIST_REVIEW",
    "AGENT_SYSTEM",
    "MANUAL_REPORT",
    name="near_miss_detection_source",
    length=32,
)

near_miss_outcome_status = enum_type(
    "HARM_PREVENTED",
    "NO_HARM",
    "PENDING_FOLLOWUP",
    "UNKNOWN",
    name="near_miss_outcome_status",
    length=32,
)

learning_evidence_source_type = enum_type(
    "PHARMACIST_REVIEW",
    "INTERVENTION",
    "NEAR_MISS",
    "DISPENSE",
    name="learning_evidence_source_type",
    length=32,
)

learning_evidence_label = enum_type(
    "CONFIRMED_HARMFUL_PATTERN",
    "PREVENTED_HARMFUL_PATTERN",
    "SAFE_OVERRIDE",
    "LOW_VALUE_ALERT",
    "UNRESOLVED_EVENT",
    "INSUFFICIENT_EVIDENCE",
    name="learning_evidence_label",
    length=40,
)


def upgrade() -> None:
    with op.batch_alter_table("prescriptions", recreate="always") as batch_op:
        batch_op.alter_column("status", existing_type=old_prescription_status, type_=new_prescription_status)

    with op.batch_alter_table("agent_events", recreate="always") as batch_op:
        batch_op.alter_column("event_type", existing_type=old_agent_event_type, type_=new_agent_event_type)

    op.create_table(
        "pharmacist_reviews",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("prescription_id", sa.Integer(), sa.ForeignKey("prescriptions.id"), nullable=False),
        sa.Column("pharmacist_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("status", pharmacist_review_status, nullable=False),
        sa.Column("decision", pharmacist_decision, nullable=True),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("acknowledgement_reason", sa.Text(), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_pharmacist_reviews_id", "pharmacist_reviews", ["id"])
    op.create_index("ix_pharmacist_reviews_prescription_id", "pharmacist_reviews", ["prescription_id"])
    op.create_index("ix_pharmacist_reviews_pharmacist_id", "pharmacist_reviews", ["pharmacist_id"])
    op.create_index("ix_pharmacist_reviews_hospital_id", "pharmacist_reviews", ["hospital_id"])

    op.create_table(
        "pharmacist_interventions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("pharmacist_review_id", sa.Integer(), sa.ForeignKey("pharmacist_reviews.id"), nullable=False),
        sa.Column("prescription_id", sa.Integer(), sa.ForeignKey("prescriptions.id"), nullable=False),
        sa.Column("alert_id", sa.Integer(), sa.ForeignKey("clinical_alerts.id"), nullable=True),
        sa.Column("intervention_type", intervention_type, nullable=False),
        sa.Column("severity", enum_type("LOW", "MEDIUM", "HIGH", "CRITICAL", name="alert_severity", length=20), nullable=False),
        sa.Column("reason_code", sa.String(length=80), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("recommended_change", sa.Text(), nullable=False),
        sa.Column("doctor_contacted", sa.Boolean(), nullable=False),
        sa.Column("accepted_by_doctor", sa.Boolean(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_pharmacist_interventions_id", "pharmacist_interventions", ["id"])
    op.create_index("ix_pharmacist_interventions_pharmacist_review_id", "pharmacist_interventions", ["pharmacist_review_id"])
    op.create_index("ix_pharmacist_interventions_prescription_id", "pharmacist_interventions", ["prescription_id"])
    op.create_index("ix_pharmacist_interventions_alert_id", "pharmacist_interventions", ["alert_id"])

    op.create_table(
        "near_misses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("patient_id", sa.Integer(), sa.ForeignKey("patients.id"), nullable=False),
        sa.Column("prescription_id", sa.Integer(), sa.ForeignKey("prescriptions.id"), nullable=False),
        sa.Column("pharmacist_review_id", sa.Integer(), sa.ForeignKey("pharmacist_reviews.id"), nullable=False),
        sa.Column("alert_id", sa.Integer(), sa.ForeignKey("clinical_alerts.id"), nullable=True),
        sa.Column("event_type", sa.String(length=120), nullable=False),
        sa.Column("severity", enum_type("LOW", "MEDIUM", "HIGH", "CRITICAL", name="alert_severity", length=20), nullable=False),
        sa.Column("detection_source", near_miss_detection_source, nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("potential_harm", sa.Text(), nullable=False),
        sa.Column("prevented_action", sa.Text(), nullable=False),
        sa.Column("contributing_factors", sa.JSON(), nullable=False),
        sa.Column("outcome_status", near_miss_outcome_status, nullable=False),
        sa.Column("learning_status", sa.String(length=40), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_near_misses_id", "near_misses", ["id"])
    op.create_index("ix_near_misses_hospital_id", "near_misses", ["hospital_id"])
    op.create_index("ix_near_misses_patient_id", "near_misses", ["patient_id"])
    op.create_index("ix_near_misses_prescription_id", "near_misses", ["prescription_id"])
    op.create_index("ix_near_misses_pharmacist_review_id", "near_misses", ["pharmacist_review_id"])
    op.create_index("ix_near_misses_alert_id", "near_misses", ["alert_id"])

    op.create_table(
        "local_learning_evidence",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("hospital_id", sa.Integer(), sa.ForeignKey("hospitals.id"), nullable=False),
        sa.Column("source_type", learning_evidence_source_type, nullable=False),
        sa.Column("source_id", sa.Integer(), nullable=False),
        sa.Column("prescription_id", sa.Integer(), sa.ForeignKey("prescriptions.id"), nullable=False),
        sa.Column("alert_type", sa.String(length=120), nullable=False),
        sa.Column("medication_context", sa.JSON(), nullable=False),
        sa.Column("risk_features", sa.JSON(), nullable=False),
        sa.Column("clinician_action", sa.String(length=120), nullable=False),
        sa.Column("pharmacist_action", sa.String(length=120), nullable=False),
        sa.Column("outcome_label", learning_evidence_label, nullable=False),
        sa.Column("near_miss_label", sa.Boolean(), nullable=False),
        sa.Column("learning_weight", sa.Float(), nullable=False),
        sa.Column("evidence_version", sa.String(length=40), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_local_learning_evidence_id", "local_learning_evidence", ["id"])
    op.create_index("ix_local_learning_evidence_hospital_id", "local_learning_evidence", ["hospital_id"])
    op.create_index("ix_local_learning_evidence_source_id", "local_learning_evidence", ["source_id"])
    op.create_index("ix_local_learning_evidence_prescription_id", "local_learning_evidence", ["prescription_id"])


def downgrade() -> None:
    op.drop_index("ix_local_learning_evidence_prescription_id", table_name="local_learning_evidence")
    op.drop_index("ix_local_learning_evidence_source_id", table_name="local_learning_evidence")
    op.drop_index("ix_local_learning_evidence_hospital_id", table_name="local_learning_evidence")
    op.drop_index("ix_local_learning_evidence_id", table_name="local_learning_evidence")
    op.drop_table("local_learning_evidence")

    op.drop_index("ix_near_misses_alert_id", table_name="near_misses")
    op.drop_index("ix_near_misses_pharmacist_review_id", table_name="near_misses")
    op.drop_index("ix_near_misses_prescription_id", table_name="near_misses")
    op.drop_index("ix_near_misses_patient_id", table_name="near_misses")
    op.drop_index("ix_near_misses_hospital_id", table_name="near_misses")
    op.drop_index("ix_near_misses_id", table_name="near_misses")
    op.drop_table("near_misses")

    op.drop_index("ix_pharmacist_interventions_alert_id", table_name="pharmacist_interventions")
    op.drop_index("ix_pharmacist_interventions_prescription_id", table_name="pharmacist_interventions")
    op.drop_index("ix_pharmacist_interventions_pharmacist_review_id", table_name="pharmacist_interventions")
    op.drop_index("ix_pharmacist_interventions_id", table_name="pharmacist_interventions")
    op.drop_table("pharmacist_interventions")

    op.drop_index("ix_pharmacist_reviews_hospital_id", table_name="pharmacist_reviews")
    op.drop_index("ix_pharmacist_reviews_pharmacist_id", table_name="pharmacist_reviews")
    op.drop_index("ix_pharmacist_reviews_prescription_id", table_name="pharmacist_reviews")
    op.drop_index("ix_pharmacist_reviews_id", table_name="pharmacist_reviews")
    op.drop_table("pharmacist_reviews")

    with op.batch_alter_table("agent_events", recreate="always") as batch_op:
        batch_op.alter_column("event_type", existing_type=new_agent_event_type, type_=old_agent_event_type)

    with op.batch_alter_table("prescriptions", recreate="always") as batch_op:
        batch_op.alter_column("status", existing_type=new_prescription_status, type_=old_prescription_status)
