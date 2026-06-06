# MedX

MedX is a product-level platform foundation for a Privacy-Preserving Healthcare AI Operating System.

This repository is intentionally separate from FedMed. FedMed remains the research-grade federated learning engine and evidence base; MedX defines the product architecture, user roles, dashboard modules, and integration boundaries that could wrap a research engine like FedMed in a future platform.

## Current Scope

- Product landing structure
- Dashboard architecture notes
- Hospital, researcher, and admin role model
- Module-based platform skeleton
- Placeholder FedMed integration layer
- Product strategy, roadmap, and architecture documentation

## Current Non-Claims

MedX is not production-ready. It is not HIPAA compliant, GDPR compliant, clinically validated, or cleared for clinical deployment. It is a product vision and platform foundation built around a research engine.

## Repository Layout

```text
apps/
  dashboard/
  landing/
docs/
src/
  medx/
    integrations/
    modules/
tests/
```

## Development

This scaffold has no runtime service dependency yet. The Python package contains product-domain contracts and lightweight tests.

```powershell
python -m pytest
```
