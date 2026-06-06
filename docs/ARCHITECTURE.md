# MedX Architecture

MedX is organized as a modular product shell around privacy-preserving healthcare AI workflows.

## Modules

- Identity and access: hospital, researcher, and admin roles
- Organization workspace: hospital and research organization configuration
- Federated research integration: boundary for invoking FedMed-style research runs
- Evidence dashboard: benchmark summaries, model cards, and readiness notes
- Audit readiness: future event and action trail design
- Deployment operations: future environment and infrastructure orchestration

## FedMed Boundary

FedMed is treated as an external research engine. MedX should communicate with it through explicit adapters rather than importing internal experiment code directly.

The current adapter is a placeholder contract only.
