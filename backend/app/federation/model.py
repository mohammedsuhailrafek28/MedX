from __future__ import annotations

import hashlib
from pathlib import Path

import numpy as np
import torch
from torch import nn

INPUT_DIM = 14


class MedicationRiskModel(nn.Module):
    def __init__(self, input_dim: int = INPUT_DIM, *, seed: int = 42):
        super().__init__()
        self.linear = nn.Linear(input_dim, 1)
        generator = torch.Generator(device="cpu")
        generator.manual_seed(seed)
        nn.init.xavier_uniform_(self.linear.weight, generator=generator)
        nn.init.zeros_(self.linear.bias)

    def forward(self, features: torch.Tensor) -> torch.Tensor:
        return self.linear(features).squeeze(-1)


def create_model(seed: int = 42) -> MedicationRiskModel:
    return MedicationRiskModel(seed=seed)


def get_parameters(model: nn.Module) -> list[np.ndarray]:
    return [value.detach().cpu().numpy() for _, value in model.state_dict().items()]


def set_parameters(model: nn.Module, parameters: list[np.ndarray]) -> None:
    state_dict = model.state_dict()
    updated = {key: torch.tensor(value) for key, value in zip(state_dict.keys(), parameters, strict=True)}
    model.load_state_dict(updated, strict=True)


def hash_parameters(parameters: list[np.ndarray]) -> str:
    digest = hashlib.sha256()
    for parameter in parameters:
        digest.update(np.ascontiguousarray(parameter).tobytes())
    return digest.hexdigest()


def save_model_artifact(model: nn.Module, artifact_path: Path) -> str:
    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(model.state_dict(), artifact_path)
    return hashlib.sha256(artifact_path.read_bytes()).hexdigest()
