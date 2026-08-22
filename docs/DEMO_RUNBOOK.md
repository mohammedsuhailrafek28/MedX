# MedX Demo Runbook

MedX uses a deterministic SQLite database for the local presentation demo and PostgreSQL for intended production deployment. The local demo is designed to run on a Windows laptop without Docker, PostgreSQL, or internet access after dependencies have already been installed.

All displayed patient, clinician, pharmacist, hospital, federation, Sentinel, and proof records are synthetic seeded research data. The demo is not production authentication, not clinical advice, and not a real EHR.

## Start

From the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Start-MedXDemo.ps1
```

Expected primary URL:

```text
http://127.0.0.1:3000/demo
```

The launcher sets:

```text
DATABASE_URL=sqlite+aiosqlite:///./medx-demo.sqlite3
ALEMBIC_DATABASE_URL=sqlite:///./medx-demo.sqlite3
NEXT_PUBLIC_MEDX_API_URL=http://127.0.0.1:8000
```

It runs migrations, idempotent seed preparation, verified Sentinel proof preparation, read-only verification, backend startup, backend health polling, frontend startup, and frontend polling before printing `READY`.

By default, startup first backs up and rebuilds `medx-demo.sqlite3` so prior manual walkthroughs cannot change the displayed proof. For local development only, reuse an existing demo database with:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Start-MedXDemo.ps1 -ReuseExistingDatabase
```

## Preflight

With the backend and frontend running:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Test-MedXDemo.ps1
```

Expected final output:

```text
READY: MedX demo preflight completed successfully.
```

The preflight checks the SQLite file, migration revision, backend health, frontend reachability, frontend-to-backend connectivity, seeded hospitals and roles, Meera Krishnan workflow, Sentinel proof, the expected `20` ordinary FedAvg false negatives versus `12` MedX Sentinel false negatives, federation lineage, and Hospital B Sentinel prerequisites.

## Reset

Stop the demo before resetting, then run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Stop-MedXDemo.ps1
powershell -ExecutionPolicy Bypass -File scripts/Reset-MedXDemo.ps1
```

The reset script only targets `medx-demo.sqlite3`, creates a timestamped backup under `.medx-runtime/backups/`, recreates deterministic demo state, runs migrations, runs idempotent seeds, prepares the verified proof, and verifies readiness.

Create a known-good backup without resetting:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Reset-MedXDemo.ps1 -BackupOnly
```

Restore from a known-good backup:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Reset-MedXDemo.ps1 -RestoreFromBackup ".medx-runtime\backups\medx-demo.sqlite3.YYYYMMDD-HHMMSS.bak"
```

## Stop

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Stop-MedXDemo.ps1
```

The stop script reads `.medx-runtime/medx-demo-pids.json` and stops only launcher-owned process trees. It does not stop arbitrary `python`, `node`, or `npm` processes.

## Expected URLs

Backend health:

```text
http://127.0.0.1:8000/health
```

Manual review entry point:

```text
http://127.0.0.1:3000/demo
```

## Occupied Ports

If port `8000` or `3000` is occupied, the launcher exits and reports the owning PID. Do not kill unrelated processes. Either stop a stale launcher-owned MedX demo:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Stop-MedXDemo.ps1
```

Or choose an alternate frontend port:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Start-MedXDemo.ps1 -FrontendPort 3001
```

Keep backend on `8000` unless you also update the frontend API URL through the launcher parameters.

## Stale Database Recovery

If preflight reports stale migration, missing proof, or missing seeded data:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/Stop-MedXDemo.ps1
powershell -ExecutionPolicy Bypass -File scripts/Reset-MedXDemo.ps1
powershell -ExecutionPolicy Bypass -File scripts/Start-MedXDemo.ps1
powershell -ExecutionPolicy Bypass -File scripts/Test-MedXDemo.ps1
```

## PostgreSQL Accidentally Selected

If any command times out against `localhost:5432`, PostgreSQL was selected accidentally. Use the launcher or explicitly set:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx-demo.sqlite3"
$env:ALEMBIC_DATABASE_URL="sqlite:///./medx-demo.sqlite3"
```

Do not replace production PostgreSQL configuration with SQLite. SQLite is only for local demo readiness.

## Offline Presentation Procedure

Before going offline, run:

```powershell
npm run build
powershell -ExecutionPolicy Bypass -File scripts/Reset-MedXDemo.ps1
powershell -ExecutionPolicy Bypass -File scripts/Start-MedXDemo.ps1
powershell -ExecutionPolicy Bypass -File scripts/Test-MedXDemo.ps1
```

The presentation uses bundled application JavaScript, local images, local clinical seed data, local proof artifacts, and bundled Next fonts. Do not add CDN fonts, external icon packs, or remote images for the demo path.

## Backup Video Procedure

Record a short backup walkthrough after a clean preflight:

1. Open `http://127.0.0.1:3000/demo`.
2. Show Access.
3. Continue through Hospital A doctor, Meera unsafe prescription, agent findings, doctor decision, pharmacist intervention, federation learning, Hospital B counterfactual, Sentinel quarantine/proof, and Agent Trace.
4. Keep the proof manifest available at `artifacts/demo-proof/manifest.json`.

## Known Limitations

The local demo uses SQLite and deterministic localhost proof generation. Production deployment remains PostgreSQL-oriented. Sentinel is a deterministic prototype around Flower aggregation and does not provide formal poisoning guarantees, secure aggregation, differential privacy, production security, or clinical validation.
