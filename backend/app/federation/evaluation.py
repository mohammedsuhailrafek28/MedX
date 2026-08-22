from __future__ import annotations

import math

import numpy as np
import torch
from torch import nn


def compute_binary_metrics(logits: torch.Tensor, labels: torch.Tensor) -> dict[str, float]:
    probabilities = torch.sigmoid(logits)
    predictions = (probabilities >= 0.5).float()
    labels = labels.float()
    tp = float(((predictions == 1) & (labels == 1)).sum().item())
    tn = float(((predictions == 0) & (labels == 0)).sum().item())
    fp = float(((predictions == 1) & (labels == 0)).sum().item())
    fn = float(((predictions == 0) & (labels == 1)).sum().item())
    total = max(tp + tn + fp + fn, 1.0)
    precision = tp / max(tp + fp, 1.0)
    recall = tp / max(tp + fn, 1.0)
    f1 = (2.0 * precision * recall) / max(precision + recall, 1e-8)
    accuracy = (tp + tn) / total
    abstention_recall = recall
    false_negative_count = fn
    return {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "abstention_recall": abstention_recall,
        "false_negative_count": false_negative_count,
        "evaluated_sample_count": total,
        "positive_rate": float(labels.mean().item()) if labels.numel() else 0.0,
        "prediction_rate": float(predictions.mean().item()) if predictions.numel() else 0.0,
    }


def train_local_model(
    model: nn.Module,
    train_features: np.ndarray,
    train_labels: np.ndarray,
    *,
    epochs: int = 4,
    learning_rate: float = 0.05,
) -> dict[str, float]:
    optimizer = torch.optim.SGD(model.parameters(), lr=learning_rate)
    criterion = nn.BCEWithLogitsLoss()
    features = torch.tensor(train_features, dtype=torch.float32)
    labels = torch.tensor(train_labels, dtype=torch.float32)
    model.train()
    last_loss = 0.0
    for _ in range(epochs):
        optimizer.zero_grad()
        logits = model(features)
        loss = criterion(logits, labels)
        loss.backward()
        optimizer.step()
        last_loss = float(loss.item())
    metrics = compute_binary_metrics(model(features).detach(), labels)
    metrics["loss"] = last_loss
    return metrics


def evaluate_model(model: nn.Module, features: np.ndarray, labels: np.ndarray) -> tuple[float, dict[str, float]]:
    if len(features) == 0:
        return 0.0, {
            "accuracy": 0.0,
            "precision": 0.0,
            "recall": 0.0,
            "f1": 0.0,
            "abstention_recall": 0.0,
            "false_negative_count": 0.0,
            "evaluated_sample_count": 0.0,
        }
    criterion = nn.BCEWithLogitsLoss()
    model.eval()
    with torch.no_grad():
        feature_tensor = torch.tensor(features, dtype=torch.float32)
        label_tensor = torch.tensor(labels, dtype=torch.float32)
        logits = model(feature_tensor)
        loss = float(criterion(logits, label_tensor).item())
        metrics = compute_binary_metrics(logits, label_tensor)
    metrics["loss"] = loss
    return loss, metrics


def aggregate_weighted_metrics(weighted_metrics: list[tuple[int, dict[str, float]]]) -> dict[str, float]:
    totals: dict[str, float] = {}
    denominator = 0
    for count, metrics in weighted_metrics:
        denominator += count
        for key, value in metrics.items():
            if isinstance(value, (int, float)) and not math.isnan(float(value)):
                totals[key] = totals.get(key, 0.0) + float(value) * count
    if denominator == 0:
        return {}
    return {key: value / denominator for key, value in totals.items()}


def aggregate_scalar_metrics(metric_sets: list[dict[str, float]]) -> dict[str, dict[str, float]]:
    if not metric_sets:
        return {"macro": {}, "weighted": {}}
    weighted_inputs: list[tuple[int, dict[str, float]]] = []
    macro_totals: dict[str, float] = {}
    macro_denominator = 0
    false_negative_total = 0.0
    sample_total = 0
    for metrics in metric_sets:
        sample_count = int(metrics.get("evaluated_sample_count", 0) or 0)
        sample_total += sample_count
        false_negative_total += float(metrics.get("false_negative_count", 0.0))
        macro_denominator += 1
        for key, value in metrics.items():
            if key in {"false_negative_count", "evaluated_sample_count", "sample_count"}:
                continue
            if isinstance(value, (int, float)) and not math.isnan(float(value)):
                macro_totals[key] = macro_totals.get(key, 0.0) + float(value)
        filtered_metrics = {
            key: float(value)
            for key, value in metrics.items()
            if key not in {"false_negative_count", "evaluated_sample_count", "sample_count"} and isinstance(value, (int, float))
        }
        weighted_inputs.append((max(sample_count, 1), filtered_metrics))
    macro = {key: value / max(macro_denominator, 1) for key, value in macro_totals.items()}
    macro["false_negative_count"] = false_negative_total
    macro["evaluated_sample_count"] = float(sample_total)
    weighted = aggregate_weighted_metrics(weighted_inputs)
    weighted["false_negative_count"] = false_negative_total
    weighted["evaluated_sample_count"] = float(sample_total)
    return {"macro": macro, "weighted": weighted}
