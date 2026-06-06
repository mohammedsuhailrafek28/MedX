# MedX Roadmap

## Completed Foundation

- Separate MedX repository initialized
- Product strategy documented
- Next.js App Router frontend shell added
- Product landing route added
- Product platform routes added for workspaces, models, collaborations, privacy center, evidence, research, and settings
- Dashboard skeleton routes added
- Role model for admin, hospital, and researcher users
- FedMed artifact integration boundary
- Compliance gap tracker data model
- Research artifact explorer data model
- Tailwind design tokens and MVP UI components
- Lightweight tests for roles, gaps, and FedMed artifacts

## MVP Design Phase

- Expand the frontend shell into interactive product flows
- Add navigation state and route-level role views
- Add a real FedMed artifact import flow
- Display benchmark values from exported FedMed summaries
- Add artifact explorer filters and report previews
- Add editable compliance gap tracker state

## Product Prototype Phase

- Add authentication and role-aware authorization
- Add organization and hospital workspace models
- Add artifact storage and indexing
- Add evidence review workflows
- Add deployment configuration for a demo environment

## Validation Preparation Phase

- Define security threat model
- Define audit trail requirements
- Define HIPAA/GDPR readiness checklist with expert review
- Define clinical validation protocol with qualified stakeholders
- Add monitoring and incident-response planning

## Out of Scope Today

- Production deployment
- HIPAA or GDPR compliance claims
- Clinical validation claims
- EHR integration
- Diagnostic software behavior
- Copying FedMed training code into MedX
