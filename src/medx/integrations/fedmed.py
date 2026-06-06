from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Mapping


@dataclass(frozen=True)
class FedMedArtifactRef:
    summary_path: Path
    results_path: Path | None = None
    report_path: Path | None = None


class FedMedIntegration:
    """Placeholder boundary for future FedMed research-engine integration."""

    def latest_evidence(self) -> FedMedArtifactRef | None:
        return None

    def submit_research_job(self, config: Mapping[str, object]) -> str:
        raise NotImplementedError(
            "FedMed job submission is a future integration point, not implemented in MedX."
        )
