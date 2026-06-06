# MedX Architecture

MedX is organized as a product shell around privacy-preserving healthcare AI workflows. The current MVP is a Next.js App Router frontend with product routes for non-technical users and a dedicated Research Hub that preserves the FedMed evidence portal.

## Product Layers

1. Product platform routes
   - Home at `/`
   - Workspaces at `/workspaces`
   - Models at `/models`
   - Collaborations at `/collaborations`
   - Privacy Center at `/privacy-center`
   - Executive Evidence at `/evidence`
   - Research Hub at `/research`
   - Settings at `/settings`

2. Landing page at `/`
   - Hero
   - Problem and solution narrative
   - Product modules
   - FedMed research proof
   - Honesty and limitation section
   - Call to action

3. Dashboard skeleton at `/dashboard`
   - Admin view
   - Hospital view
   - Researcher view
   - Compliance view

4. Evidence surfaces
   - FedMed Results Viewer at `/dashboard/fedmed`
   - Compliance Gap Tracker at `/dashboard/compliance`
   - Research Artifact Explorer at `/dashboard/artifacts`
   - Platform Settings placeholder at `/settings` and `/dashboard/settings`

4. Domain contracts
   - Roles and permissions
   - Module catalog
   - Compliance gap definitions
   - Research artifact catalog
   - FedMed benchmark summary loader

## FedMed Integration Boundary

FedMed is treated as an external research engine. MedX should consume exported artifacts rather than importing FedMed internals.

Current boundary:

```text
FedMed exported JSON/CSV/Markdown artifacts
        |
        v
scripts/import-fedmed-artifacts.mjs
        |
        v
data/fedmed/
        |
        v
src/medx/integrations/fedmed.py
lib/fedmed-artifacts.ts
        |
        v
MedX Results Viewer and Artifact Explorer
```

The frontend loader supports benchmark CSV rows, summary JSON fields for ROC-AUC, F1, DP epsilon, FedAvg vs FedProx comparison, DP privacy-utility tradeoff, and Markdown report availability. Missing metrics remain unavailable instead of being estimated.

## Claim Boundaries

MedX must keep these boundaries visible near evidence:

- Research benchmark, not clinical validation
- Not production-ready
- Not HIPAA compliant
- Not GDPR compliant
- Not diagnostic software
- Not cleared for clinical deployment

## Design System

The frontend MVP uses Tailwind tokens in `tailwind.config.ts` and shared components in `components/`:

- Dark/light-ready color tokens
- Healthcare-oriented green, blue, warning, and risk tones
- Cards, badges, metric blocks, status indicators, and tables
- Responsive dashboard and landing layouts
- Framer Motion for landing-page entrance motion

## Future Architecture Work

- Define a stable FedMed artifact ingestion service
- Add authenticated role-aware routing
- Add persistent compliance gap state
- Add artifact indexing and search
- Add formal audit logging after governance requirements are defined
