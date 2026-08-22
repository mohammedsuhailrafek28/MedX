# MedX

**Deterministic clinical-safety workflow, federated learning proof, and Sentinel trust network for privacy-preserving hospital AI.**

MedX is a final hackathon prototype that shows a complete medication-safety journey across doctor, pharmacist, federation, and Sentinel command-center surfaces. It is designed for a live judge demo: the UI is guided, the backend is deterministic, the proof trail is persisted, and the project is explicit about prototype boundaries.

![MedX guided demo](assets/screenshots/guided-demo-entry.png)

## Final Demo Entry Point

The recommended manual review route is:

```text
http://127.0.0.1:3000/demo
```

The guided journey walks through:

- Hospital/user access selection with prototype boundaries.
- Dr. Anika Rao opening Meera Krishnan's medication-safety case.
- Four-agent review visibility: Context, Safety, Learning, and Explainability.
- Doctor override with visible reason and persisted proof.
- Pharmacist review with clinical context and final action.
- Hospital B learning view with deterministic, federated, and counterfactual proof layers.
- Sentinel replay showing ordinary FedAvg versus MedX Sentinel protection.

## What Judges Should Notice

- **Clinical workflow is finishable.** The demo progresses from patient context to medication risk review, override, pharmacy review, local learning evidence, federation, and Sentinel proof.
- **No raw patient-data federation.** Hospitals keep local evidence; the federation exchanges model updates and persisted metrics/proofs.
- **Deterministic proof, not a black box.** Agent traces, alert states, Sentinel decisions, and evidence-lineage events are visible in the UI and API.
- **Sentinel makes the final trust call.** In the verified poisoning replay, `MEDX-REN-002` is quarantined with effective weight `0`.
- **Clear prototype boundary.** The app repeatedly states it is not diagnostic software, not clinical deployment, and not a regulatory compliance claim.

## Current UI Screenshots

### Landing

![Landing page](assets/screenshots/landing-page.png)

### Guided Demo

![Guided demo entry](assets/screenshots/guided-demo-entry.png)

### Doctor Workspace

![Doctor dashboard](assets/screenshots/doctor-dashboard.png)

### Pharmacist Queue

![Pharmacist queue](assets/screenshots/pharmacist-queue.png)

### Federation Command Center

![Federation command center](assets/screenshots/federation-command-center.png)

### Sentinel Proof

![Sentinel proof](assets/screenshots/sentinel-proof.png)

## Verified Demo Claims

The canonical saved proof uses a deterministic poisoning scenario with seed `20260807`.

- Ordinary FedAvg false negatives: `20`
- MedX Sentinel false negatives: `12`
- Difference: `8` fewer false negatives in this deterministic prototype scenario
- `MEDX-REN-002`: `QUARANTINE`
- Effective weight for quarantined update: `0`
- Migration head: `0015_add_stage8_evidence_lineage`

## Core Surfaces

- `/demo` - guided judge journey
- `/doctor` and `/doctor/patients` - doctor workflow
- `/pharmacist` and `/pharmacist/queue` - pharmacist workflow
- `/federation` - multi-hospital Flower federation command center
- `/sentinel` - Sentinel trust/proof dashboard
- `/agent-trace` - persisted clinical agent timeline

## Architecture

```text
Next.js guided frontend
  |
  v
FastAPI clinical + federation APIs
  |
  v
SQLite demo database with Alembic migrations
  |
  +--> Deterministic clinical safety agents
  +--> Pharmacist review + local learning evidence
  +--> Flower federation prototype
  +--> Sentinel trust and site-safety agents
```

## Run The Final Demo Locally

Install dependencies first if needed:

```powershell
npm install
pip install -r requirements.txt
```

Prepare the deterministic demo database and verified proof:

```powershell
python scripts/prepare_medx_demo.py --database medx-demo.sqlite3 --ensure-verified-proof
```

Start the full application with the demo launcher:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Start-MedXDemo.ps1
```

Open:

```text
http://127.0.0.1:3000/demo
```

Stop safely:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Stop-MedXDemo.ps1
```

## Manual Backend Startup

If you prefer separate terminals:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx-demo.sqlite3"
python -m backend.app.run_server
```

Second terminal:

```powershell
$env:NEXT_PUBLIC_MEDX_API_URL="http://127.0.0.1:8000"
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Health check:

```text
http://127.0.0.1:8000/health
```

## Verification Commands

```powershell
npm test
npm run lint
npm run build
npm exec tsc -- --noEmit
npm run test:e2e
python -m pytest -q
python -m alembic upgrade head
python scripts/verify_medx_demo.py
```

## Prototype Limitations

MedX is a localhost research prototype for hackathon evaluation. It does not provide clinical validation, production authentication, secure aggregation, differential privacy, encrypted transport, EHR integration, HIPAA/GDPR certification, or diagnostic authorization. All patients, hospitals, proofs, and metrics in this repository are deterministic prototype/demo data.

## Sensitive Files

This submission intentionally excludes local `.env` files, SQLite databases, runtime logs, dependency folders, generated build output, local agent/tooling folders, and uploaded runtime artifacts. Configure runtime environment variables locally when running the demo.
