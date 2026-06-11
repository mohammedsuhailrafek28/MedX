# ChestMNIST Benchmark Report

Dataset: ChestMNIST

Benchmark runs: 12

Seeds: 42, 123, 2026

Failures: 0 failures

Methods compared: Centralized, FedAvg, FedProx, FedProx + DP

Metrics recorded:

- Accuracy: 0.743
- Precision: 0.211
- Recall: 0.018
- F1: 0.033
- ROC-AUC: 0.629
- Loss: 0.412
- Epsilon: 4.2559

Privacy signals:

- Federated learning was used for collaborative model evaluation.
- Differential Privacy was included for the FedProx + DP run.
- Privacy budget was recorded as epsilon 4.2559.
- No raw data movement was indicated.

Limitations:

- This is a research benchmark only.
- It is not clinical validation.
- It is not diagnostic software.
- It is not HIPAA/GDPR certified.
