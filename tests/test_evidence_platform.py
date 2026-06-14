import io
import sys
from pathlib import Path

import pytest
from starlette.datastructures import UploadFile

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.main import app, health  # noqa: E402
from backend.app.schemas.healthcare_model import HealthcareModelCreate  # noqa: E402
from backend.app.schemas.workspace import WorkspaceCreate  # noqa: E402
from backend.app.services.action_planner import generate_action_plan  # noqa: E402
from backend.app.services.artifact_parser import parse_artifact_text  # noqa: E402
from backend.app.services.evidence_analyzer import analyze_evidence  # noqa: E402
from backend.app.services.storage import StorageValidationError, store_upload  # noqa: E402


SAMPLE_ARTIFACT = """
ChestMNIST benchmark report
Seeds: 42, 123, 2026
Failures: 0 failures
Accuracy: 0.743
Precision: 0.211
Recall: 0.018
F1: 0.033
ROC-AUC: 0.629
Loss: 0.412
Epsilon: 4.2559
Differential Privacy and federated learning are documented.
No raw data movement is indicated.
Grad-CAM explainability and SHAP review are available.
Calibration limitations and threshold analysis are documented.
Not clinical validation. Not diagnostic software. Not HIPAA/GDPR certified.
"""


@pytest.mark.asyncio
async def test_health_endpoint_imports_without_database_connection():
    response = await health()

    assert response["status"] == "ok"


def test_evidence_history_endpoint_is_registered():
    paths = {route.path for route in app.routes}

    assert "/api/evidence-history" in paths


def test_platform_persistence_endpoints_are_registered():
    paths = {route.path for route in app.routes}

    assert "/api/workspaces" in paths
    assert "/api/workspaces/{slug}" in paths
    assert "/api/models" in paths
    assert "/api/models/{slug}" in paths
    assert "/api/audit-events" in paths
    assert "/api/mission-control/live-summary" in paths


def test_demo_create_workspace_schema_defaults_are_safe():
    workspace = WorkspaceCreate(
        slug="demo-workspace",
        name="Demo Workspace",
        description="Demo-only workspace for evidence review.",
    )

    assert workspace.status == "Active"
    assert workspace.organization_type == "Hospital Network"
    assert workspace.privacy_status == "Patient data remains local"
    assert workspace.evidence_count == 0
    assert workspace.model_count == 0


def test_demo_create_model_schema_defaults_are_safe():
    model = HealthcareModelCreate(
        slug="demo-model",
        name="Demo Model",
        version="v1",
        modality="Chest X-Ray",
    )

    assert model.workspace_slug == "apollo"
    assert model.collaboration_type == "Multi Institution"
    assert model.status == "Experimental"
    assert model.evidence_status == "Pending"
    assert model.confidence == 72


@pytest.mark.asyncio
async def test_upload_markdown_storage_accepts_supported_text_file():
    upload = UploadFile(filename="report.md", file=io.BytesIO(SAMPLE_ARTIFACT.encode("utf-8")))

    stored = await store_upload(upload)

    assert stored["filename"] == "report.md"
    assert stored["artifact_type"] == "md"
    assert stored["content_text"] == SAMPLE_ARTIFACT
    assert Path(stored["file_path"]).exists()
    assert len(stored["content_hash"]) == 64


@pytest.mark.asyncio
async def test_upload_storage_rejects_invalid_files():
    upload = UploadFile(filename="report.exe", file=io.BytesIO(b"not allowed"))

    with pytest.raises(StorageValidationError):
        await store_upload(upload)


def test_parse_metrics_and_dataset_signals():
    signals = parse_artifact_text(SAMPLE_ARTIFACT, "report.md")

    assert signals.benchmark_detected is True
    assert signals.metrics["f1"][0] == 0.033
    assert signals.metrics["roc_auc"][0] == 0.629
    assert signals.seeds == [42, 123, 2026]
    assert "ChestMNIST" in signals.dataset_signals


def test_detect_privacy_explainability_and_calibration_limitation():
    signals = parse_artifact_text(SAMPLE_ARTIFACT, "report.md")

    assert "Differential Privacy" in signals.privacy_signals
    assert "federated learning" in signals.privacy_signals
    assert "Grad-CAM" in signals.explainability_signals
    assert "SHAP" in signals.explainability_signals
    assert "calibration limitations" in signals.calibration_signals


def test_create_evidence_review_from_real_parsed_content():
    review = analyze_evidence(parse_artifact_text(SAMPLE_ARTIFACT, "report.md"))

    assert review.evidence_strength == "Strong"
    assert review.privacy_status == "Protected"
    assert review.explainability_status == "Available"
    assert review.calibration_status == "Incomplete"
    assert review.clinical_validation_status == "Not Established"
    assert review.deployment_readiness == "Research Only"
    assert 60 <= review.confidence <= 90


def test_create_action_plan_from_review():
    review = analyze_evidence(parse_artifact_text(SAMPLE_ARTIFACT, "report.md"))
    tasks = generate_action_plan(review)

    titles = {task.title for task in tasks}
    assert "External Validation" in titles
    assert "Calibration Study" in titles
    assert "Compliance Gap Review" in titles
