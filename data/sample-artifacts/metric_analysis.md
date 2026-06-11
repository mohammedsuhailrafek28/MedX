# Metric Analysis

Metrics reviewed:

- ROC-AUC: 0.59 to 0.63
- F1: near zero at threshold 0.5
- Accuracy: exact-match behavior can be misleading for multi-label data
- Precision and recall require threshold analysis

Detected explanations:

- Class imbalance can dominate F1.
- Threshold 0.5 is likely too strict.
- ROC-AUC can remain informative while binary F1 is low.

This is research evidence, not a clinical performance claim.
