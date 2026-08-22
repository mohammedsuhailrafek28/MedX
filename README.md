# MedX

**Collaborative Healthcare AI Without Sharing Patient Data**

![MedX Mission Control](assets/screenshots/mission-control.png)

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38bdf8)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-UI-70e0ca)
![Python](https://img.shields.io/badge/Python-Tests-3776ab)
![Federated Learning](https://img.shields.io/badge/Federated_Learning-FedMed-70e0ca)
![Research Prototype](https://img.shields.io/badge/Status-Research_Prototype-f0b968)

## What is MedX?

MedX is a collaborative healthcare AI operating system that enables institutions to build and improve AI together without centralizing patient data.

It is the product layer around privacy-preserving healthcare AI collaboration: workspaces, model cards, evidence reports, privacy status, explainability demos, model health views, and clear claim boundaries.

## Why MedX Exists

Healthcare data is fragmented across hospitals, labs, and research groups. Institutions cannot easily share patient data, yet useful healthcare AI needs diverse evidence, privacy controls, explainability, and human review.

MedX exists to make that collaboration understandable. It creates a product layer where healthcare teams can see what is being built, what evidence exists, what privacy boundaries apply, and what cannot yet be claimed.

## Product Experience

### Landing Page

![Landing Page](assets/screenshots/landing-page.png)

### Mission Control

![Mission Control](assets/screenshots/mission-control.png)

### Workspaces

![Workspaces](assets/screenshots/workspaces.png)

### Models

![Models](assets/screenshots/models.png)

### Hospital Network

![Hospital Network](assets/screenshots/hospital-network.png)

### Privacy Center

![Privacy Center](assets/screenshots/privacy-center.png)

### Research Hub

![Research Hub](assets/screenshots/research-hub.png)

### Claims

![Claims Page](assets/screenshots/claims-page.png)

## Core Capabilities

- Mission Control
- Workspaces
- Hospital Network
- Model Registry
- Agentic Governance Review
- Autonomous Action Planner
- Workspace Monitor
- Privacy Center
- Explainability
- Model Monitoring
- Real PostgreSQL Evidence Engine
- Deterministic Evidence Analysis
- Evidence History
- Evidence Reports
- Research Hub
- Claims & Boundaries

## FedMed Research Foundation

FedMed is the independent research engine behind MedX.

FedMed provides:

- Federated learning
- FedAvg / FedProx
- Differential Privacy
- Grad-CAM explainability
- ChestMNIST benchmark evidence
- Calibration and metric analysis
- Healthcare readiness gap analysis

FedMed repository: [github.com/mohammedsuhailrafek28/FedMed](https://github.com/mohammedsuhailrafek28/FedMed)

## Architecture

```text
MedX Platform
  |
  v
Product Operating Layer
  |
  v
FedMed Research Engine
  |
  v
Evidence Reports
```

MedX does not copy FedMed code. It treats FedMed as a separate research foundation and imports exported research artifacts through a product boundary.

## Demo Flows

Competition Demo Flow:

```text
Models -> New Research Model -> Governance Review -> Action Plan
  -> Apollo Workspace -> Inject Disruption -> Mission Control
  -> Analyze Evidence Artifact -> Evidence Review -> Action Plan
  -> Evidence History
```

Hospital Admin Flow:

```text
Landing -> Mission Control -> Workspace -> Model -> Privacy Center -> Evidence -> Claims
```

Researcher Flow:

```text
Research Hub -> Experiment Workspace -> Benchmark Viewer -> Artifact Explorer -> Gap Analysis
```

## Claims & Boundaries

MedX is intentionally honest about what it is and is not.

- Research prototype
- Not diagnostic software
- Not clinical deployment
- Not HIPAA/GDPR certified
- Not a replacement for medical review

Benchmark results and evidence reports are research artifacts. They are not clinical validation.

## Tech Stack

Frontend:

- Next.js
- TypeScript
- Tailwind CSS
- Framer Motion

Research foundation:

- Python
- PyTorch
- Flower
- Opacus
- Grad-CAM
- ChestMNIST

Backend branch:

- A FastAPI read-only platform layer exists on the `fullstack-platform` branch.

Evidence platform:

- FastAPI
- PostgreSQL
- SQLAlchemy 2.x
- Alembic
- Pydantic
- Deterministic artifact parsing

## Real Evidence Engine

MedX now includes a PostgreSQL-backed evidence engine on `main`.

It can:

- Upload `.md`, `.txt`, `.csv`, and `.json` evidence artifacts
- Parse real artifact text
- Detect metrics, privacy signals, explainability signals, calibration limits, and readiness gaps
- Generate deterministic evidence reviews
- Generate deterministic action plans
- Persist artifact, review, and action-plan history

The engine does not use LLMs and does not make clinical claims.

## Run Locally

```bash
npm install
npm run dev
```

Run frontend tests:

```bash
npm test
```

Run the Stage 1 doctor workflow frontend against the validated clinical backend:

```bash
$env:NEXT_PUBLIC_MEDX_API_URL="http://127.0.0.1:8000"
npm run dev
```

Doctor workflow routes:

```text
http://localhost:3000/doctor
http://localhost:3000/doctor/patients
http://localhost:3000/doctor/prescriptions/{prescription_id}
http://localhost:3000/agent-trace
```

If `NEXT_PUBLIC_MEDX_DOCTOR_ID` is not set, the frontend falls back to the public
`/api/v1/clinical/prototype-context` endpoint and resolves Dr. Anika Rao safely instead of hardcoding IDs.

Canonical Stage 1 doctor-workflow setup on Windows PowerShell:

```bash
$repo = "C:\Users\HAIL\Downloads\MedX-main\MedX-main"
Set-Location $repo
$env:DATABASE_URL = "sqlite:///./medx-demo.sqlite3"
$env:NEXT_PUBLIC_MEDX_API_URL = "http://127.0.0.1:8000"

alembic upgrade head
python scripts/seed_medx_clinical_demo.py
python -m backend.app.run_server
```

In a second terminal:

```bash
Set-Location C:\Users\HAIL\Downloads\MedX-main\MedX-main
$env:NEXT_PUBLIC_MEDX_API_URL = "http://127.0.0.1:8000"
npm run dev
```

Health check:

```text
http://127.0.0.1:8000/health
```

Seed-script selection:

- `scripts/seed_medx_clinical_demo.py` is the canonical doctor-workflow seed. It creates Dr. Anika Rao, Meera Krishnan, Arjun Patel, the medication catalogue, seeded prescription context, alerts, and agent events required by `/doctor` and `/agent-trace`.
- `scripts/seed_medx_demo.py` seeds non-clinical product-platform workspaces and models. It is not required for the Stage 1 doctor workflow.

Prototype demo journeys:

```text
Meera Krishnan:
Doctor dashboard -> Patients -> Meera Krishnan
-> Create prescription
-> Add ibuprofen with full prescribing details
-> Run MedX Safety Review
-> Inspect warfarin + NSAID and CKD risk alerts
-> Add prototype renal evidence if requested
-> Revise item to paracetamol
-> Re-run review
-> Confirm blocking alerts are superseded/resolved
-> Finalise
-> Open /agent-trace with the latest run_id

Arjun Patel:
Doctor dashboard -> Patients -> Arjun Patel
-> Create prescription
-> Add amoxicillin
-> Run MedX Safety Review
-> Confirm recorded allergy alert blocks finalisation
-> Enter clinician-owned override reason
-> Re-check finalisation status under the implemented backend policy
```

Prototype limitations:

- Simulated prototype evidence only
- Requires clinician review
- Not for clinical use
- No production authentication or EHR integration
- Federated evidence labels are simulated backend outputs

## Stage 4 Real Flower Federation

Stage 4B hardens the localhost Flower prototype for deterministic reproducibility and evidence provenance on top of the verified clinical workflow.

What it proves:

- Three synthetic hospitals keep separate local medication-safety evidence.
- Local learning evidence created from pharmacist interventions, near misses, and dispense outcomes becomes hospital-local training data.
- Every canonical hospital dataset is deterministic from seed `20260807` and currently contains `123` local rows: `3` workflow-derived prototype rows plus `120` deterministic synthetic rows.
- Dataset manifests persist per hospital so repeated runs can prove the exact same local training and validation inputs were used.
- Flower exchanges model parameters and aggregate metrics only.
- Raw local evidence rows do not enter federation round/client persistence.
- Validation stays hospital-local. The server aggregates scalar validation metrics, but it does not centralize raw validation rows.
- Each communication round persists experiment, round, client, event, and model-version metadata for inspection.
- The API exposes both `model_weights_hash` and `artifact_hash`:
  - `model_weights_hash`: canonical hash of the learned PyTorch parameters
  - `artifact_hash`: hash of the saved `.pt` artifact file on disk

What it does not claim:

- Differential privacy
- Secure aggregation
- Encrypted updates
- Production security
- Clinical validation
- Real hospital deployment
- Sentinel trust enforcement

Stage 4 hospital profiles:

- `MEDX-CHN-001`: General primary care and lower-risk dispense outcomes
- `MEDX-REN-002`: Renal and geriatric risk, CKD, anticoagulants, NSAID near misses
- `MEDX-ALG-003`: Allergy, contraindication, and incomplete-record abstention cases

Stage 4B provenance model:

- `workflow_derived_prototype`: seeded pharmacist interventions, near misses, and dispense outcomes already present in the MedX clinical workflow
- `deterministic_synthetic_case`: reproducible non-clinical demonstration rows generated inside each simulated hospital client

Flower execution details:

- Version: `flwr==1.8.0`
- Mode: `flwr.server.start_server` with `flwr.client.start_numpy_client`
- Runtime: localhost, offline, CPU-only, no Ray required
- Model: compact PyTorch logistic classifier over `medx-federation-v1` structured features
- Objective: predict escalation/abstention risk from structured local medication-safety evidence
- Reproducibility boundary: client ordering, model initialization, dataset generation, and round evaluation are deterministic for the same seed

Canonical Stage 4B baseline metrics with seed `20260807` and `3` rounds:

- Round 0 macro validation loss `0.725736161073049`, macro F1 `0.37979797979797975`
- Round 1 macro validation loss `0.6868179241816202`, macro F1 `0.5196078431372548`
- Round 2 macro validation loss `0.6509405573209127`, macro F1 `0.5893874643874644`
- Round 3 macro validation loss `0.6178427537282308`, macro F1 `0.5977207977207977`
- Final canonical `model_weights_hash`: `5d9ec785bfbafca10f4a2f6f07f12c2b0ebafe5b23a059c12dbb2e2b00948119`
- Final canonical `artifact_hash`: `1fa56193e397e5a71ae82b932e5e2dc4a947ac84f07c1b21e4d7a8e2416f0df5`

Canonical Stage 4B PowerShell demo:

```bash
$env:DATABASE_URL = "sqlite:///./medx-stage4.sqlite3"
python -m alembic upgrade head
python scripts/seed_medx_clinical_demo.py
python scripts/run_medx_federation_demo.py --scenario baseline --rounds 3 --seed 20260807
```

Prototype federation API:

- `GET /api/v1/federation/prototype-context`
- `POST /api/v1/federation/experiments`
- `POST /api/v1/federation/experiments/{experiment_id}/run`
- `GET /api/v1/federation/experiments`
- `GET /api/v1/federation/experiments/{experiment_id}`
- `GET /api/v1/federation/experiments/{experiment_id}/rounds`
- `GET /api/v1/federation/experiments/{experiment_id}/clients`
- `GET /api/v1/federation/experiments/{experiment_id}/events`
- `GET /api/v1/federation/model-versions`

Frontend compatibility:

- Doctor/pharmacist workflows remain backend-compatible and unchanged.
- The dashboard continues to resolve seeded users through public prototype-context endpoints instead of hardcoded seed IDs.
- `NEXT_PUBLIC_MEDX_FEDERATION_ADMIN_ID` is the safe frontend env var for a configured federation admin when needed.
- Frontends do not need to reconstruct federation state from unrelated endpoints. `FederationRunResponse` includes dataset summaries, per-round metadata, client results, event history, macro metrics, per-hospital metrics, and final hash fields in one response.

## Stage 5 Sentinel Autonomous Trust

Stage 5 adds a deterministic Sentinel agent network inside the real Flower aggregation path. Sentinel is operational: it sees every client update before aggregation, decides how that update should participate, applies the action by changing effective aggregation weight or excluding the update, evaluates site-specific deployment safety after local validation, updates trust memory, and persists the full explanation trace.

Sentinel separates two judgments:

- Update trust asks whether a hospital update is technically trustworthy enough to aggregate. Actions are `ACCEPT`, `DOWNWEIGHT`, and `QUARANTINE`.
- Site safety asks whether the resulting global model is safe enough for a hospital's local distribution. Recommendations are `ALLOW`, `FLAG_FOR_REVIEW`, and `ABSTAIN_TO_LOCAL_FALLBACK`.

This distinction is important for `MEDX-REN-002`: renal/geriatric heterogeneity is not treated as malicious by itself. The REN update can be accepted while the final global model is still flagged or routed to local fallback when recall regresses against the isolated-local model.

Sentinel agents:

- `IntegrityAgent`: hard schema, shape, finite-value, metadata, sample-count, hash, and manifest checks. Hard failures force quarantine.
- `UpdateTrustAgent`: adaptive peer/history scoring with update norm, cosine direction, local metrics, evidence volume, provenance summary, and prior trust history.
- `SiteSafetyAgent`: compares round-0 global, isolated-local, previous global, and current global metrics per hospital.
- `SentinelCoordinator`: owns the enforceable loop: Perceive -> Assess -> Decide -> Act -> Evaluate -> Reflect -> Record.

Trust policy:

- Version: `sentinel-policy-v1`
- Hard integrity failures quarantine updates.
- Adaptive update scoring uses peer median, median absolute deviation, peer direction, and hospital history rather than one universal threshold.
- `ACCEPT` keeps normal sample-weighted FedAvg.
- `DOWNWEIGHT` multiplies effective sample weight by a policy multiplier.
- `QUARANTINE` sets effective contribution to zero and excludes parameters.
- If too few valid clients remain, Sentinel retains the previous global model and records a guarded round.

Deterministic scenarios:

- `baseline`: all three hospitals submit valid heterogeneous updates.
- `noisy`: one hospital submits a reproducibly noisy finite update, expected to be downweighted.
- `poisoning`: one hospital submits a deterministic sign-flipped update, expected to be quarantined when severe adaptive signals agree.
- `integrity_failure`: one update contains invalid schema or non-finite parameters and is quarantined before aggregation.
- `low_quality`: valid structure with degraded metrics, expected to be downweighted or flagged.

Canonical Sentinel commands:

```bash
python scripts/run_medx_sentinel_demo.py --scenario baseline --rounds 3 --seed 20260807
python scripts/run_medx_sentinel_demo.py --scenario poisoning --rounds 3 --seed 20260807 --compare-fedavg
```

Prototype Sentinel API:

- `GET /api/v1/sentinel/prototype-context`
- `GET /api/v1/sentinel/runs`
- `GET /api/v1/sentinel/runs/{run_id}`
- `GET /api/v1/sentinel/runs/{run_id}/events`
- `GET /api/v1/sentinel/runs/{run_id}/client-assessments`
- `GET /api/v1/sentinel/runs/{run_id}/site-assessments`
- `GET /api/v1/sentinel/hospitals/trust`
- `GET /api/v1/sentinel/hospitals/{hospital_id}/trust`
- `POST /api/v1/sentinel/experiments/compare`

Observed Stage 5 one-round comparison with seed `20260807`:

- Baseline ordinary FedAvg and Sentinel both produced macro F1 `0.5196078431372548`, recall `0.5746753246753247`, and false negatives `10.0`; all updates were accepted.
- Baseline Sentinel still recommended `ABSTAIN_TO_LOCAL_FALLBACK` for `MEDX-REN-002` because global recall remained below isolated-local recall.
- Poisoned ordinary FedAvg produced macro F1 `0.3345238095238095`, recall `0.3885281385281385`, and false negatives `15.0`.
- Poisoned Sentinel aggregation produced macro F1 `0.42696078431372547`, recall `0.4794372294372294`, and false negatives `12.0`.
- In the poisoning scenario, `MEDX-REN-002` was quarantined with effective weight `0`; the peer updates were downweighted with effective weights `62` each.

Sentinel limitations:

- Sentinel is a deterministic localhost prototype around Flower aggregation.
- Sentinel inspects model-update summaries, in-memory parameters, and aggregate metrics only.
- Raw hospital records and raw model parameter arrays are not persisted centrally.
- No differential privacy, secure aggregation, encrypted transport, formal poisoning guarantees, production security, HIPAA/GDPR compliance, clinical validation, or real hospital deployment are claimed.

Windows troubleshooting:

- Set `DATABASE_URL` explicitly when running Alembic, seed, API, and CLI commands against the same SQLite file.
- Do not run `next build` and Playwright E2E in parallel because both touch `.next/`.

## Stage 6 Federation and Sentinel Command Center

Stage 6 adds the judge-facing frontend for the real Flower and Sentinel workflow. It is specifically for federation administration and clinical AI safety operation; doctor and pharmacist workflows remain on their dedicated pages.

Dashboard routes:

- `http://localhost:3000/federation`
- `http://localhost:3000/federation/experiments/{experiment_id}`
- `http://localhost:3000/sentinel`
- `http://localhost:3000/sentinel/runs/{run_id}`

Stage 6 API additions:

- `GET /api/v1/federation/experiments/{experiment_id}/detail`
- `POST /api/v1/sentinel/experiments/compare` now returns `sentinel_run_id` and hospital codes for dashboard linking.

PowerShell setup from a clean local checkout:

```powershell
cd C:\Users\HAIL\Downloads\MedX-main\MedX-main
$env:DATABASE_URL="sqlite:///./medx_stage6_demo.sqlite3"
python -m alembic upgrade head
$env:DATABASE_URL="sqlite+aiosqlite:///./medx_stage6_demo.sqlite3"
python scripts/seed_medx_clinical_demo.py
python scripts/seed_medx_clinical_demo.py
```

Run backend and frontend:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx_stage6_demo.sqlite3"
python -m backend.app.run_server
```

```powershell
$env:NEXT_PUBLIC_MEDX_API_URL="http://127.0.0.1:8000"
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Canonical CLI proof:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx_stage6_demo.sqlite3"
python scripts/run_medx_federation_demo.py --rounds 3 --seed 20260807
python scripts/run_medx_sentinel_demo.py --scenario poisoning --rounds 3 --seed 20260807 --compare-fedavg
```

Canonical dashboard proof:

- Open `/federation`.
- Click `Run Poisoning Comparison`.
- Confirm the UI reports ordinary FedAvg false negatives `20` and Sentinel false negatives `12`.
- Confirm `MEDX-REN-002` is `QUARANTINE` with effective weight `0`.
- Open the experiment detail and Sentinel run trace links.

Persisted-result fallback:

- `/federation` loads the latest persisted Sentinel run if one exists.
- If a live comparison fails, the dashboard leaves the latest verified persisted result visible and labels it as persisted rather than live.
- Use the retry button or rerun the canonical CLI command to repopulate the database.

Reset procedure:

```powershell
Remove-Item .\medx_stage6_demo.sqlite3 -ErrorAction SilentlyContinue
$env:DATABASE_URL="sqlite:///./medx_stage6_demo.sqlite3"
python -m alembic upgrade head
$env:DATABASE_URL="sqlite+aiosqlite:///./medx_stage6_demo.sqlite3"
python scripts/seed_medx_clinical_demo.py
python scripts/run_medx_sentinel_demo.py --scenario poisoning --rounds 3 --seed 20260807 --compare-fedavg
```

90-second dashboard demo path:

1. Show `/federation` with three non-IID hospitals and local evidence counts.
2. Point to the privacy boundary: raw records remain hospital-local; only updates, hashes, sample counts, aggregate metrics, and trust signals reach the coordinator.
3. Run or open the poisoning comparison.
4. Show `MEDX-REN-002` quarantined with effective weight `0`.
5. Show false negatives reduced from `20` to `12`.
6. Show site-specific `ABSTAIN_TO_LOCAL_FALLBACK` as a safety action, not a generic model failure.
7. Open `/sentinel/runs/{run_id}` and inspect the autonomous agent trace.

Stage 6 prototype limitations:

- Dashboard values come from localhost prototype APIs and deterministic synthetic/workflow-derived evidence.
- The command center does not claim production clinical validation, compliance certification, differential privacy, secure aggregation, encrypted production transport, or formal poisoning guarantees.
- Live Flower execution is synchronous; the UI shows an indeterminate running state and does not fake streaming.

Build the app:

```bash
npm run build
```

Run Python tests:

```bash
python -m pytest
```

Run the evidence backend locally:

```bash
docker compose up -d postgres
alembic upgrade head
python -m backend.app.run_server
```

Evidence analyzer:

```text
http://localhost:3000/evidence/analyze
```

Evidence history:

```text
http://localhost:3000/evidence/history
```

## Stage 7 Demo Resilience and Operator Runbook

Stage 7 makes the live judging path resilient and explicit. The Federation Command Center now separates saved verified proof replay from live Flower/Sentinel execution, and the backend persists an explicit comparison proof so unrelated FedAvg and Sentinel experiments are never paired heuristically.

Stage 7 API additions:

- `GET /api/v1/sentinel/proofs`
- `GET /api/v1/sentinel/proofs/{proof_id}/replay`

Canonical fresh preparation on Windows PowerShell:

```powershell
cd C:\Users\HAIL\Downloads\MedX-main\MedX-main
python scripts/prepare_medx_demo.py --database medx-demo.sqlite3 --ensure-verified-proof
```

Start the backend:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx-demo.sqlite3"
python -m backend.app.run_server
```

Start the frontend:

```powershell
$env:NEXT_PUBLIC_MEDX_API_URL="http://127.0.0.1:8000"
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Read-only preflight:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx-demo.sqlite3"
python scripts/verify_medx_demo.py
```

Live poisoning comparison:

- Open `http://localhost:3000/federation`.
- Confirm a `SAVED VERIFIED RUN` is already visible.
- Use `Run Poisoning Comparison` only when you want a fresh live run.
- The dashboard keeps the latest verified proof visible if a live comparison fails.

Replay verified proof:

- Open `http://localhost:3000/federation`.
- In `Saved Demo Selector`, choose the verified poisoning proof.
- Click `Replay Verified Proof`.
- Confirm the status says no Flower run, database write, or trust-history update was started.

Safe fresh-database reset:

```powershell
python scripts/reset_medx_demo_database.py --database medx-demo-reset.sqlite3
python scripts/prepare_medx_demo.py --database medx-demo-reset.sqlite3 --ensure-verified-proof
```

The reset command refuses broad paths such as `.`, directories, non-SQLite files, and home-directory targets. If a target SQLite file already exists, it is backed up before replacement. Prefer creating a fresh named database instead of deleting the active demo database.

Proof manifest:

```powershell
$env:DATABASE_URL="sqlite+aiosqlite:///./medx-demo.sqlite3"
python scripts/write_medx_demo_manifest.py
```

The manifest is written to `artifacts/demo-proof/manifest.json` and includes the git commit, migration revision, deterministic seed, experiment IDs, dataset-manifest hash, model hashes, metrics, client actions, site recommendations, trace count, and prototype limitations. It intentionally excludes raw clinical records, raw local rows, and parameter arrays.

Five-minute demo runbook:

```text
0:00-0:30  Meera's dangerous prescription
0:30-1:10  Clinical agents inspect and explain
1:10-1:50  Pharmacist catches the near miss
1:50-2:30  Evidence remains local and enters federation
2:30-3:10  Three non-IID hospitals train with Flower
3:10-4:00  Poisoned update enters the simulation
4:00-4:30  Sentinel quarantines REN and reduces false negatives
4:30-5:00  Site-specific abstention and complete audit trace
```

Spoken fallback lines:

- If clinical APIs are slow: "The workflow is persisted; I will reload the patient and continue from the saved prescription state."
- If pharmacy transition is slow: "The pharmacist queue is reading the same public clinical workflow state, so the handoff can be resumed without reseeding."
- If Flower cannot start: "The saved verified proof is available; I will replay the persisted run instead of pretending a live run completed."
- If a port is occupied: "The preparation and preflight commands are independent of the frontend port, so I can restart only the local UI."
- If the internet is unavailable: "The proof is deterministic and local; no external service is required for the verified replay."
- If a live comparison times out: "The dashboard preserves the last verified proof and labels the failed attempt honestly."

Truth boundary:

- Evidence provenance proof: doctor/pharmacist workflow activity creates structured hospital-local learning evidence that enters the next local federation dataset.
- Sentinel protection proof: a deterministic poisoning simulation shows ordinary FedAvg with 20 false negatives versus Sentinel with 12.
- Do not claim one newly recorded near miss directly caused the 20-to-12 reduction.

Stage 7 limitations:

- This is still a localhost prototype with deterministic synthetic/workflow-derived evidence.
- No differential privacy, secure aggregation, production authentication, encrypted production transport, formal poisoning guarantee, clinical validation, or compliance certification is claimed.
- Recharts may emit transient layout warnings during responsive first paint in development, but the command-center charts render and the production build passes.

## Repository Branches

`main`  
Stable polished MedX product MVP with deterministic governance demos and PostgreSQL evidence processing.

`presentation-assets`  
README, screenshots, GIFs, and demo materials.

`fullstack-platform`  
FastAPI backend/API-backed evolution branch.

## Future Roadmap

- Backend integration
- Authentication
- Workspace creation
- Model registry persistence
- Real artifact refresh lifecycle
- Clinical validation path

## Demo Readiness

MedX is now intended to support a 2-3 minute live demo:

1. Create a research model.
2. Generate governance review.
3. Generate action plan.
4. Inject workspace disruption.
5. Analyze a real evidence artifact.
6. Review persisted evidence history.

After this phase, development should stop and shift to demo video, pitch practice, judge Q&A, and presentation polish.
