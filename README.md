# MedX

MedX is a product-level platform foundation for a Privacy-Preserving Healthcare AI Operating System.

FedMed remains the separate research-grade federated healthcare AI engine. MedX is the product and platform layer around that proof: Mission Control, workspaces, model registry, privacy center, evidence surfaces, explainability demos, monitoring demos, and research artifact explorer.

## MVP Scope

- Next.js App Router frontend shell
- Product landing page for collaborative healthcare AI
- Product IA for workspaces, models, collaborations, privacy, evidence, research, and settings
- Mission Control as the primary operating center
- Lightweight dashboard access hub for technical and research surfaces
- FedMed Results Viewer route for exported benchmark artifacts
- Compliance Gap Tracker route for HIPAA, GDPR, clinical validation, audit trail, and security gaps
- Research Artifact Explorer route for benchmark reports, calibration analysis, healthcare readiness gap analysis, and development diary
- Tailwind-based healthcare AI design system with cards, badges, and status indicators
- Python product contracts for roles, modules, compliance gaps, artifacts, and FedMed artifact loading

## FedMed Boundary

MedX does not copy FedMed code. The current integration boundary reads exported FedMed artifact summaries through `src/medx/integrations/fedmed.py`.

Expected future artifacts include benchmark summaries, result tables, calibration analysis, readiness reports, and development diary exports.

## Import FedMed Artifacts

MedX reads local copies of exported FedMed artifacts from `data/fedmed/`.

```powershell
npm run import:fedmed
```

To import from another FedMed checkout:

```powershell
$env:FEDMED_REPO_PATH="C:\path\to\FedMed"
npm run import:fedmed
```

The dashboard treats these as research artifacts only. Missing artifacts are shown as unavailable instead of estimated.

## Non-Claims

MedX is not production-ready. MedX is not HIPAA compliant, GDPR compliant, clinically validated, cleared for clinical deployment, or diagnostic software.

FedMed benchmark results shown in MedX must be presented as research benchmarks, not clinical validation.

See `/claims` for the single source of truth on product, clinical, research, compliance, and demo boundaries.

## Repository Layout

```text
apps/
  dashboard/README.md
  landing/README.md
app/
  mission-control/
  claims/
  workspaces/
  models/
  collaborations/
  privacy-center/
  evidence/
  research/
  settings/
  dashboard/
    artifacts/
    compliance/
    fedmed/
    settings/
  page.tsx
components/
docs/
  ARCHITECTURE.md
  MEDX_PRODUCT_STRATEGY.md
  ROADMAP.md
src/
  medx/
    artifacts.py
    compliance.py
    integrations/
      fedmed.py
    modules/
      catalog.py
    roles.py
tests/
```

## Product Routes

```text
/                         Home
/mission-control          Primary MedX operating center
/workspaces               Hospital/research workspaces
/models                   Model registry
/collaborations           Institution collaborations
/privacy-center           Plain-language privacy center
/evidence                 Executive evidence overview
/research                 Research Hub powered by FedMed
/claims                   Claims and boundaries
/settings                 Platform settings placeholder
/dashboard                Technical access hub
/dashboard/fedmed         FedMed benchmark viewer
/dashboard/artifacts      Research artifact explorer
/dashboard/artifacts/[slug]
```

## Run Locally

Install frontend dependencies:

```powershell
npm install
```

Configure the frontend API URL:

```powershell
Copy-Item .env.example .env.local
```

`.env.local` should contain:

```text
NEXT_PUBLIC_MEDX_API_URL=http://localhost:8000
```

Start the FastAPI backend:

```powershell
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the Next.js frontend in a second terminal:

```powershell
npm run dev
```

Local URLs:

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- Backend health check: `http://localhost:8000/health`

Run Python product-contract tests:

```powershell
python -m pytest
```

Run backend API tests:

```powershell
python -m pytest backend/app/tests
```

Build the frontend:

```powershell
npm run build
```

## Screenshots

Screenshots should be captured after each presentation-ready UI milestone.

- Landing: `docs/screenshots/landing.png`
- Mission Control: `docs/screenshots/mission-control.png`
- Hospital Network: `docs/screenshots/hospital-network.png`
- Privacy Center: `docs/screenshots/privacy-center.png`
- Model Registry: `docs/screenshots/model-registry.png`
- Explainability: `docs/screenshots/explainability.png`
- Monitoring: `docs/screenshots/monitoring.png`
- Research Hub: `docs/screenshots/research-hub.png`
- FedMed Evidence: `docs/screenshots/fedmed-evidence.png`
- Artifact Explorer: `docs/screenshots/artifact-explorer.png`
