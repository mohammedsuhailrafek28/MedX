from __future__ import annotations

import asyncio
import os
from pathlib import Path
import subprocess
import sys

import uvicorn

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def run(*args: str) -> None:
    subprocess.run(args, cwd=ROOT, check=True, env=os.environ.copy())


def reset_sqlite_database() -> None:
    database_url = os.environ.get("DATABASE_URL", "")
    if not database_url.startswith("sqlite:///"):
        return
    db_path = Path(database_url.removeprefix("sqlite:///"))
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()


if __name__ == "__main__":
    reset_sqlite_database()
    run(sys.executable, "-m", "alembic", "upgrade", "head")
    run(sys.executable, "scripts/seed_medx_clinical_demo.py")
    run(sys.executable, "scripts/seed_medx_clinical_demo.py")
    run(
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
        "Stage 6 persisted proof",
    )
    uvicorn.run(
        "backend.app.main:app",
        host="127.0.0.1",
        port=int(os.environ.get("MEDX_E2E_API_PORT", "8000")),
        loop="asyncio",
    )
