# MedX

MedX is a product-level platform foundation for a Privacy-Preserving Healthcare AI Operating System.

FedMed remains the separate research-grade federated healthcare AI engine. MedX is the product and platform layer around that proof: landing page, dashboard skeleton, results viewer, compliance gap tracker, and research artifact explorer.

## MVP Scope

- Next.js App Router frontend shell
- Landing page with problem, solution, modules, FedMed proof, honesty section, and call to action
- Dashboard skeleton for admin, hospital, researcher, and compliance views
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

## Repository Layout

```text
apps/
  dashboard/README.md
  landing/README.md
app/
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

## Run Locally

Install frontend dependencies:

```powershell
npm install
```

Run the Next.js app:

```powershell
npm run dev
```

Run Python product-contract tests:

```powershell
python -m pytest
```

Build the frontend:

```powershell
npm run build
```

## Screenshots

Screenshots should be captured after each presentation-ready UI milestone.

- Landing: `docs/screenshots/landing.png`
- Dashboard: `docs/screenshots/dashboard.png`
- FedMed Evidence: `docs/screenshots/fedmed-evidence.png`
- Artifact Explorer: `docs/screenshots/artifact-explorer.png`
