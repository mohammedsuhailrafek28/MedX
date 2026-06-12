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

