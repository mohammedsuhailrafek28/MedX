# MedX Product Strategy

## 1. What MedX Is

MedX is a product vision and platform foundation for collaborative healthcare AI: a place where institutions can build and improve AI together without sharing patient data. It is designed to coordinate hospitals, researchers, evidence artifacts, compliance gaps, and privacy-preserving AI workflows through a product platform.

## 2. How FedMed Fits Inside MedX

FedMed is the separate research-grade federated healthcare AI engine. MedX treats FedMed as a research module and evidence source. FedMed produces benchmarks, reports, calibration notes, and readiness analysis; MedX reads those exported artifacts through an integration boundary and presents them in a product context.

MedX does not copy FedMed code or become the training engine.

## 3. Target Users

- Hospital teams evaluating participation in privacy-preserving AI research
- Researchers reviewing federated learning evidence and limitations
- Admins coordinating platform configuration, governance, and artifact review
- Product stakeholders translating research evidence into a platform roadmap

## 4. Core Value Proposition

MedX turns federated healthcare AI research evidence into a product operating layer. It makes benchmark artifacts, model limitations, role-specific workflows, and compliance gaps visible without overstating clinical or regulatory readiness.

## 5. System Modules

- Landing page
- Workspaces
- Model registry
- Institution collaborations
- Privacy Center
- Executive Evidence
- Research Hub
- Product dashboard
- Admin view
- Hospital view
- Researcher view
- Compliance view
- FedMed Results Viewer
- Compliance Gap Tracker
- Research Artifact Explorer
- Design system
- FedMed artifact integration layer

## 6. What Is Implemented Now

- Next.js landing page
- Next.js dashboard skeleton
- Product information architecture for workspaces, models, collaborations, privacy, evidence, research, and settings
- FedMed results viewer structure
- Compliance gap tracker structure
- Research artifact explorer structure
- Tailwind healthcare AI design tokens
- Role, module, compliance, artifact, and integration contracts
- Tests for role permissions, compliance gaps, and FedMed artifact loading

## 7. What Remains Research-Only

Federated training, ChestMNIST benchmarking, FedAvg, FedProx, differential privacy accounting, Grad-CAM, calibration analysis, and research reports remain in FedMed.

MedX displays or indexes exported evidence from those research workflows but does not execute the research engine directly in the MVP.

## 8. What Is Not Production-Ready

MedX is not production-ready. It does not provide hardened authentication, regulated audit trails, clinical safety workflows, validated deployment infrastructure, hospital EHR integration, production monitoring, or compliance-certified controls.

## 9. Competition Pitch

Most AI demos focus on a model or a single dashboard. MedX positions evidence, governance, and privacy-preserving collaboration as the product surface. FedMed proves the technical research direction; MedX packages that evidence into a platform story for hospitals, researchers, and administrators.

## 10. Future Roadmap

1. Convert static screens into a working web app.
2. Add real FedMed artifact ingestion.
3. Build role-aware dashboard routes.
4. Add results viewer charts and report previews.
5. Add compliance gap tracker workflows.
6. Add artifact explorer indexing and search.
7. Add authentication and organization workspaces.
8. Define audit logging and security requirements.
9. Validate compliance assumptions with qualified experts.
10. Pursue clinical validation only through a formal expert-reviewed protocol.

## Explicit Claim Boundaries

MedX does not claim HIPAA compliance, GDPR compliance, production readiness, clinical validation, diagnostic use, or clinical deployment suitability.
