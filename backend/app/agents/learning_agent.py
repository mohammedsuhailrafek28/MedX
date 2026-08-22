from __future__ import annotations

from backend.app.agents.federated import FederatedEvidenceAgent
from backend.app.models.clinical import LearningEvidenceLabel
from backend.app.models.clinical import LearningEvidenceSourceType
from backend.app.models.clinical import Override
from backend.app.models.clinical import Prescription


LearningAgent = FederatedEvidenceAgent


class LocalLearningEvidenceAgent:
    evidence_version = "local-evidence-v1"

    def build_from_review(
        self,
        *,
        prescription: Prescription,
        source_type: LearningEvidenceSourceType,
        source_id: int,
        pharmacist_action: str,
        alert_type: str = "",
        near_miss_label: bool = False,
        outcome_label: LearningEvidenceLabel | None = None,
        risk_features: list[str] | None = None,
    ) -> dict[str, object]:
        overrides: list[Override] = [override for alert in prescription.alerts for override in alert.overrides]
        clinician_action = "override" if overrides else prescription.status.value.lower()
        medications = [item.medication.generic_name.lower() for item in prescription.items]
        diagnoses = [diagnosis.lower().replace(" ", "_") for diagnosis in prescription.patient.diagnoses]
        active_meds = [str(entry.get("name", "")).lower().replace(" ", "_") for entry in prescription.patient.active_medications]
        derived_risk_features = sorted(set((risk_features or []) + diagnoses + active_meds))

        if outcome_label is None:
            if near_miss_label:
                outcome_label = LearningEvidenceLabel.PREVENTED_HARMFUL_PATTERN
            elif pharmacist_action == "dispense":
                outcome_label = LearningEvidenceLabel.LOW_VALUE_ALERT
            elif clinician_action == "override" and pharmacist_action in {"approve", "ready_to_dispense"}:
                outcome_label = LearningEvidenceLabel.SAFE_OVERRIDE
            elif pharmacist_action in {"hold", "request_modification"}:
                outcome_label = LearningEvidenceLabel.UNRESOLVED_EVENT
            else:
                outcome_label = LearningEvidenceLabel.INSUFFICIENT_EVIDENCE

        return {
            "hospital_id": prescription.hospital_id,
            "source_type": source_type,
            "source_id": source_id,
            "prescription_id": prescription.id,
            "alert_type": alert_type,
            "medication_context": {
                "medications": medications,
                "patient_age": prescription.patient.age,
                "synthetic": True,
            },
            "risk_features": derived_risk_features,
            "clinician_action": clinician_action,
            "pharmacist_action": pharmacist_action,
            "outcome_label": outcome_label,
            "near_miss_label": near_miss_label,
            "learning_weight": 1.0 if near_miss_label else 0.35 if pharmacist_action == "dispense" else 0.75,
            "evidence_version": self.evidence_version,
        }
