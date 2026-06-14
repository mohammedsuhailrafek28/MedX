# MedX Evidence Platform

MedX can process evidence artifacts into deterministic reviews and action plans.

This branch adds a PostgreSQL-backed FastAPI evidence platform. It remains a research and governance foundation, not clinical software.

## Start PostgreSQL

```bash
docker compose up -d postgres
```

The local database uses:

```text
DATABASE_URL=postgresql+psycopg://postgres:password@localhost:5432/medx
```

## Run Migrations

```bash
set DATABASE_URL=postgresql+psycopg://postgres:password@localhost:5432/medx
alembic upgrade head
```

PowerShell:

```powershell
$env:DATABASE_URL="postgresql+psycopg://postgres:password@localhost:5432/medx"
alembic upgrade head
```

## Start Backend

```bash
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

On Windows, use the included runner so psycopg async sessions use a compatible event loop:

```powershell
$env:DATABASE_URL="postgresql+psycopg://postgres:password@localhost:5432/medx"
python -m backend.app.run_server
```

Key endpoints:

- `GET /health`
- `GET /api/workspaces`
- `GET /api/workspaces/{slug}`
- `POST /api/workspaces`
- `GET /api/models`
- `GET /api/models/{slug}`
- `POST /api/models`
- `GET /api/audit-events`
- `GET /api/mission-control/live-summary`
- `POST /api/artifacts/upload`
- `GET /api/artifacts`
- `GET /api/artifacts/{artifact_id}`
- `POST /api/artifacts/{artifact_id}/analyze`
- `GET /api/evidence-reviews/{review_id}`
- `POST /api/evidence-reviews/{review_id}/action-plan`
- `GET /api/action-plans/{review_id}`
- `GET /api/evidence-history`

Write endpoints are intentionally limited to demo-safe creation: workspaces, model profiles, artifact upload, evidence
analysis, and action-plan generation. There are no update or delete endpoints yet.

## Seed Demo Platform Data

After migrations, seed the controlled demo records:

```powershell
$env:DATABASE_URL="postgresql+psycopg://postgres:password@localhost:5432/medx"
python scripts/seed_medx_demo.py
```

The seed script is idempotent. It creates:

- Apollo Collaborative Network
- AIIMS Research Workspace
- Fortis Network
- Pneumonia Detection v1.4
- Chest X-Ray Foundation Model
- Retina Screening v2

It also writes audit events for created workspaces and models.

## Verify Live Evidence Flow

With `DATABASE_URL` pointing at a migrated PostgreSQL database:

```powershell
$env:DATABASE_URL="postgresql+psycopg://postgres:password@localhost:5432/medx"
python scripts/verify_evidence_platform.py
```

This script exercises the FastAPI route handlers through ASGI and persists records to PostgreSQL:

1. Health check.
2. Upload sample ChestMNIST artifact.
3. Analyze artifact.
4. Fetch persisted artifact.
5. Fetch persisted evidence review.
6. Generate and fetch persisted action plan.
7. Fetch persisted evidence history.
8. Fetch persisted audit events.
9. Fetch Mission Control live summary counts.

## Start Frontend

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000/evidence/analyze
```

For the product platform surfaces, also open:

```text
http://localhost:3000/mission-control
http://localhost:3000/workspaces
http://localhost:3000/models
```

Set the API URL when needed:

```powershell
$env:NEXT_PUBLIC_MEDX_API_URL="http://127.0.0.1:8000"
npm run dev
```

## Use `/evidence/analyze`

You can either upload a `.md`, `.txt`, `.csv`, or `.json` artifact, or choose a sample FedMed artifact.

The local frontend flow:

1. Reads artifact text.
2. Detects metrics, privacy signals, explainability signals, calibration limitations, and readiness boundaries.
3. Generates a deterministic evidence review.
4. Generates a deterministic action plan.

No uploaded content is executed.

## What Is Real

- PostgreSQL schema for artifacts, evidence reviews, and action plans.
- PostgreSQL schema for workspaces, healthcare model profiles, and audit events.
- Alembic migrations for the evidence and platform tables.
- FastAPI upload, analysis, review, and action-plan endpoints.
- FastAPI workspace, model registry, audit trail, and Mission Control live-summary endpoints.
- Deterministic parser for `.md`, `.txt`, `.csv`, and `.json` artifacts.
- Deterministic evidence-review rules.
- Deterministic action-plan rules.
- Idempotent demo seed script for platform records.
- Frontend live-backend mode with local fallback for Mission Control, Workspaces, Models, and model detail pages.
- Sample artifact flow for judges and reviewers.

## What Is Not Real

- No authentication or accounts.
- No RBAC or JWT.
- No LLM or chatbot.
- No clinical validation.
- No HIPAA/GDPR compliance certification.
- No production deployment readiness claim.
- No real clinical prediction API.
- No real hospital integration.
- No real model training from the MedX frontend.
- No update or delete workflow.
