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
- Privacy Center
- Explainability
- Model Monitoring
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

## Repository Branches

`main`  
Stable polished MedX product MVP.

`presentation-assets`  
README, screenshots, GIFs, and demo materials.

`fullstack-platform`  
FastAPI backend/API-backed evolution branch.

## Future Roadmap

- Backend integration
- Database
- Authentication
- Workspace creation
- Model registry persistence
- Real artifact refresh lifecycle
- Clinical validation path

