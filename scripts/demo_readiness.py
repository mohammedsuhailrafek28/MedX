from __future__ import annotations

import argparse
import asyncio
import json
import os
from datetime import UTC, datetime
from pathlib import Path
import shutil
import subprocess
import sys

from sqlalchemy import func, select, text

from backend.app.db import get_session_factory
from backend.app.models.clinical import Hospital, LocalLearningEvidence, Patient, User, UserRole
from backend.app.models.federation import FederationModelVersion
from backend.app.models.sentinel import SentinelComparisonProof, SentinelEvent


ROOT = Path(__file__).resolve().parents[1]
PROOF_MANIFEST = ROOT / "artifacts" / "demo-proof" / "manifest.json"


def sqlite_async_url(path: str) -> str:
    return f"sqlite+aiosqlite:///{Path(path).resolve().as_posix()}"


def sqlite_sync_url(path: str) -> str:
    return f"sqlite:///{Path(path).resolve().as_posix()}"


def run_command(*args: str, env: dict[str, str] | None = None) -> None:
    subprocess.run(args, cwd=ROOT, check=True, env=env or os.environ.copy())


def validate_reset_database_path(path_value: str) -> Path:
    path = Path(path_value).expanduser()
    if path_value.strip() in {"", ".", "./", "\\", "/", str(Path.home())}:
        raise ValueError("Refusing broad or home-directory reset target")
    if path.exists() and path.is_dir():
        raise ValueError("Refusing to reset a directory")
    if path.suffix.lower() not in {".sqlite", ".sqlite3", ".db"}:
        raise ValueError("Reset target must be an explicit SQLite database file")
    resolved = path.resolve()
    if resolved.parent == Path.home().resolve():
        raise ValueError("Refusing to place demo database directly in the home directory")
    return resolved


async def readiness_snapshot() -> dict[str, object]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        revision = (await session.execute(text("select version_num from alembic_version"))).scalar_one_or_none()
        anika = await session.scalar(select(User).where(User.email == "anika.rao@medx-demo.local", User.role == UserRole.DOCTOR))
        priya = await session.scalar(select(User).where(User.email == "priya.menon@medx-demo.local", User.role == UserRole.PHARMACIST))
        federation_admin = await session.scalar(select(User).where(User.email == "federation.admin@medx-demo.local", User.role == UserRole.FEDERATION_ADMIN))
        meera = await session.scalar(select(Patient).where(Patient.name == "Meera Krishnan"))
        arjun = await session.scalar(select(Patient).where(Patient.name == "Arjun Patel"))
        hospitals = (await session.execute(select(func.count(Hospital.id)))).scalar_one()
        evidence = (await session.execute(select(func.count(LocalLearningEvidence.id)))).scalar_one()
        proof = await session.scalar(select(SentinelComparisonProof).order_by(SentinelComparisonProof.created_at.desc(), SentinelComparisonProof.id.desc()))
        trace_events = 0
        model_artifacts = 0
        if proof is not None:
            trace_events = (await session.execute(select(func.count(SentinelEvent.id)).where(SentinelEvent.run_id == proof.sentinel_run_id))).scalar_one()
            model_artifacts = (
                await session.execute(
                    select(func.count(FederationModelVersion.id)).where(
                        FederationModelVersion.experiment_id.in_([proof.baseline_experiment_id, proof.sentinel_experiment_id])
                    )
                )
            ).scalar_one()
        return {
            "migration_revision": revision,
            "doctor_anika": bool(anika),
            "pharmacist_priya": bool(priya),
            "federation_admin": bool(federation_admin),
            "patient_meera": bool(meera),
            "patient_arjun": bool(arjun),
            "hospital_count": hospitals,
            "local_learning_evidence_count": evidence,
            "proof": proof,
            "trace_event_count": trace_events,
            "model_artifact_count": model_artifacts,
        }


def proof_to_manifest(proof: SentinelComparisonProof, *, migration_revision: str, trace_event_count: int) -> dict[str, object]:
    return {
        "git_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "migration_revision": migration_revision,
        "scenario": proof.scenario,
        "seed": proof.deterministic_seed,
        "round_count": proof.round_count,
        "baseline_experiment_id": proof.baseline_experiment_id,
        "sentinel_experiment_id": proof.sentinel_experiment_id,
        "sentinel_run_id": proof.sentinel_run_id,
        "dataset_manifest_hash": proof.dataset_manifest_hash,
        "baseline_model_hash": proof.baseline_model_hash,
        "protected_model_hash": proof.protected_model_hash,
        "baseline_metrics": proof.baseline_metrics,
        "sentinel_metrics": proof.sentinel_metrics,
        "client_actions": proof.client_actions,
        "effective_weights": [
            {"hospital_id": item.get("hospital_id"), "hospital_code": item.get("hospital_code"), "effective_weight": item.get("effective_weight")}
            for item in proof.client_actions
        ],
        "site_recommendations": proof.site_recommendations,
        "trace_event_count": trace_event_count,
        "verification_status": proof.verification_status.value,
        "verification_summary": proof.verification_summary,
        "created_at": datetime.now(UTC).isoformat(),
        "prototype_limitations": proof.limitations,
    }


def validate_manifest_payload(payload: dict[str, object]) -> None:
    forbidden_terms = [
        "Meera",
        "Arjun",
        "medical_record_number",
        "prescription_items",
        "patient_record",
        "parameter_arrays",
        "model_parameters",
    ]
    text_payload = json.dumps(payload)
    for term in forbidden_terms:
        if term in text_payload:
            raise ValueError(f"Proof manifest contains forbidden raw-data marker: {term}")
    required = ["git_commit", "migration_revision", "scenario", "seed", "baseline_experiment_id", "sentinel_experiment_id", "sentinel_run_id"]
    missing = [key for key in required if not payload.get(key)]
    if missing:
        raise ValueError(f"Proof manifest missing required fields: {', '.join(missing)}")


async def write_manifest() -> Path:
    snapshot = await readiness_snapshot()
    proof = snapshot["proof"]
    if proof is None:
        raise RuntimeError("No Sentinel comparison proof exists")
    payload = proof_to_manifest(proof, migration_revision=str(snapshot["migration_revision"]), trace_event_count=int(snapshot["trace_event_count"]))
    validate_manifest_payload(payload)
    PROOF_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    PROOF_MANIFEST.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return PROOF_MANIFEST


async def print_checklist(*, read_only: bool) -> int:
    snapshot = await readiness_snapshot()
    checks = [
        ("database reachable", True),
        ("migration revision current", snapshot["migration_revision"] == "0015_add_stage8_evidence_lineage"),
        ("Dr. Anika Rao exists", bool(snapshot["doctor_anika"])),
        ("Priya Menon exists", bool(snapshot["pharmacist_priya"])),
        ("federation admin exists", bool(snapshot["federation_admin"])),
        ("Meera and Arjun exist", bool(snapshot["patient_meera"] and snapshot["patient_arjun"])),
        ("three federation hospitals exist", int(snapshot["hospital_count"]) >= 3),
        ("workflow-derived evidence exists", int(snapshot["local_learning_evidence_count"]) > 0),
        ("verified Sentinel poisoning proof exists", bool(snapshot["proof"]) and snapshot["proof"].verification_status.value == "VERIFIED"),
        ("persisted agent trace exists", int(snapshot["trace_event_count"]) > 0),
        ("model artifacts are referenced", int(snapshot["model_artifact_count"]) >= 2),
    ]
    blocked = [label for label, ok in checks if not ok and label in {"database reachable", "migration revision current", "verified Sentinel poisoning proof exists"}]
    warnings = [label for label, ok in checks if not ok and label not in blocked]
    for label, ok in checks:
        status = "READY" if ok else ("BLOCKED" if label in blocked else "WARNING")
        print(f"{status}: {label}")
    if read_only:
        print("READY: preflight completed without requested mutations")
    if blocked:
        return 2
    return 1 if warnings else 0


def reset_database(path_value: str) -> Path:
    target = validate_reset_database_path(path_value)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        backup = target.with_suffix(target.suffix + f".bak-{datetime.now(UTC).strftime('%Y%m%d%H%M%S')}")
        shutil.copy2(target, backup)
        target.unlink()
        print(f"READY: backed up existing database to {backup}")
    target.touch()
    print(f"READY: prepared fresh explicit demo database at {target}")
    return target


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    prepare = sub.add_parser("prepare")
    prepare.add_argument("--database", default="medx-demo.sqlite3")
    prepare.add_argument("--ensure-verified-proof", action="store_true")
    sub.add_parser("verify")
    sub.add_parser("manifest")
    reset = sub.add_parser("reset")
    reset.add_argument("--database", required=True)
    args = parser.parse_args()

    if args.command == "prepare":
        env = os.environ.copy()
        env["ALEMBIC_DATABASE_URL"] = sqlite_sync_url(args.database)
        env["DATABASE_URL"] = sqlite_async_url(args.database)
        run_command(sys.executable, "-m", "alembic", "upgrade", "head", env=env)
        run_command(sys.executable, "scripts/seed_medx_clinical_demo.py", env=env)
        run_command(sys.executable, "scripts/seed_medx_clinical_demo.py", env=env)
        if args.ensure_verified_proof:
            run_command(
                sys.executable,
                "scripts/run_medx_sentinel_demo.py",
                "--scenario",
                "poisoning",
                "--rounds",
                "3",
                "--seed",
                "20260807",
                "--compare-fedavg",
                "--name",
                "Stage 7 verified proof",
                env=env,
            )
        os.environ["DATABASE_URL"] = env["DATABASE_URL"]
        code = asyncio.run(print_checklist(read_only=False))
        if code == 0:
            manifest = asyncio.run(write_manifest())
            print(f"READY: proof manifest written to {manifest}")
        print("READY: dashboard http://localhost:3000/federation")
        print("READY: sentinel http://localhost:3000/sentinel")
        return code
    if args.command == "verify":
        return asyncio.run(print_checklist(read_only=True))
    if args.command == "manifest":
        manifest = asyncio.run(write_manifest())
        print(f"READY: proof manifest written to {manifest}")
        return 0
    if args.command == "reset":
        reset_database(args.database)
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
