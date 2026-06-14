# MedX Demo Deployment

This guide prepares MedX for a production-style demo deployment.

MedX remains a demo and research prototype. It is not diagnostic software, not clinical deployment, and not HIPAA/GDPR certified.

## Stack

- Frontend: Vercel
- Backend: Render Web Service
- Database: Render PostgreSQL

## Backend on Render

Create a Render Web Service from this repository.

Build command:

```bash
pip install -r requirements.txt
```

Start command:

```bash
uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT
```

Required environment variables:

```text
DATABASE_URL=<Render PostgreSQL internal connection string>
FRONTEND_ORIGIN=https://<your-vercel-app>.vercel.app
MEDX_WRITE_UPLOAD_FILES=false
```

`MEDX_WRITE_UPLOAD_FILES=false` makes PostgreSQL the source of truth for uploaded artifact content. Local file writing is only useful for development/debugging.

## Render PostgreSQL

Create a Render PostgreSQL database and attach its connection string to the backend as `DATABASE_URL`.

MedX accepts either:

```text
postgresql://...
postgres://...
postgresql+psycopg://...
```

The backend normalizes Render-style PostgreSQL URLs to the `psycopg` SQLAlchemy driver.

## Migrations

Run migrations against the Render database:

```bash
DATABASE_URL=<render-database-url> alembic upgrade head
```

Expected current head:

```text
0006_store_artifact_content
```

## Seed Demo Data

Seed demo workspaces and models:

```bash
DATABASE_URL=<render-database-url> python scripts/seed_medx_demo.py
```

The seed script is idempotent.

## Verify Backend

Run the live verification script:

```bash
DATABASE_URL=<render-database-url> python scripts/verify_evidence_platform.py
```

The script verifies:

- workspace creation persists
- model creation persists with selected metadata
- artifact upload persists
- evidence review persists
- action plan persists
- audit events are created
- Mission Control live summary returns updated counts
- audit events can be fetched

Health check:

```text
GET https://<render-backend-url>/health
```

Expected fields:

```json
{
  "status": "ok",
  "service": "medx-evidence-platform",
  "database": "reachable",
  "migration_revision": "0006_store_artifact_content"
}
```

## Frontend on Vercel

Create a Vercel project from this repository.

Required environment variable:

```text
NEXT_PUBLIC_MEDX_API_URL=https://<render-backend-url>
```

Build command:

```bash
npm run build
```

The frontend falls back to local static demo data if the backend is unavailable.

## Post-Deploy Checklist

Backend:

- `/health` returns `status: ok`
- `/health` reports `database: reachable`
- migrations are applied to head
- seed script completes
- verification script completes
- evidence analyzer endpoint works
- evidence history endpoint returns persisted results
- audit events endpoint returns events

Frontend:

- Vercel URL loads
- Mission Control loads
- `/workspaces` loads and can create a demo workspace when backend is available
- `/models` loads and can persist a demo research model when backend is available
- `/evidence/analyze` works
- sample artifact analysis works
- `/evidence/history` shows persisted result
- `/audit` shows persisted audit events

## What Is Deployed

- Next.js product frontend
- FastAPI backend
- PostgreSQL-backed workspaces, model profiles, artifacts, evidence reviews, action plans, and audit events
- Deterministic evidence review and action-plan generation
- Demo-safe CRUD-lite creation flows

## What Remains Demo-Only

- No authentication
- No RBAC or JWT
- No clinical prediction API
- No LLM API
- No real hospital integration
- No HIPAA/GDPR certification
- No clinical validation
- No production readiness claim
