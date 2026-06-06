import json

from medx.integrations.fedmed import load_benchmark_summary


def test_loads_exported_fedmed_benchmark_summary(tmp_path):
    summary_path = tmp_path / "summary.json"
    summary_path.write_text(
        json.dumps(
            {
                "dataset": "ChestMNIST",
                "methods": ["FedAvg", "FedProx", "FedProx + DP"],
                "aggregate": {
                    "roc_auc": {"mean": 0.61, "std": 0.02},
                    "f1": {"mean": 0.04, "std": 0.01},
                    "epsilon": {"mean": 4.25, "std": 0.0},
                },
                "limitations": ["Research benchmark only"],
                "clinical_validation": False,
            }
        ),
        encoding="utf-8",
    )

    summary = load_benchmark_summary(summary_path)

    assert summary.dataset == "ChestMNIST"
    assert summary.methods == ("FedAvg", "FedProx", "FedProx + DP")
    assert summary.metrics["roc_auc"].mean == 0.61
    assert summary.metrics["f1"].std == 0.01
    assert summary.metrics["epsilon"].mean == 4.25
    assert summary.limitations == ("Research benchmark only",)
    assert summary.disclaimer == "Research benchmark, not clinical validation."
    assert not summary.is_clinical_validation


def test_unavailable_metrics_remain_unavailable(tmp_path):
    summary_path = tmp_path / "summary.json"
    summary_path.write_text(json.dumps({"dataset": "ChestMNIST"}), encoding="utf-8")

    summary = load_benchmark_summary(summary_path)

    assert summary.metrics["roc_auc"].mean is None
    assert summary.metrics["f1"].mean is None
    assert summary.metrics["epsilon"].mean is None
