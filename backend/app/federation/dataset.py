from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
from random import Random

import numpy as np

from backend.app.federation.contracts import FEATURE_SCHEMA_VERSION
from backend.app.federation.contracts import HospitalDatasetSummary
from backend.app.federation.contracts import SYNTHETIC_DATASET_VERSION
from backend.app.federation.contracts import SYNTHETIC_PROVENANCE
from backend.app.federation.contracts import WORKFLOW_PROVENANCE
from backend.app.models.clinical import LearningEvidenceLabel


FEATURE_NAMES = [
    "age_band_elderly",
    "ckd_flag",
    "hypertension_flag",
    "diabetes_flag",
    "allergy_known_flag",
    "anticoagulant_flag",
    "nsaid_flag",
    "beta_lactam_flag",
    "renal_risk_indicator",
    "missing_evidence_indicator",
    "high_severity_indicator",
    "pharmacist_hold_indicator",
    "near_miss_indicator",
    "dispense_indicator",
]

SYNTHETIC_CASES_BY_HOSPITAL = {
    "MEDX-CHN-001": 120,
    "MEDX-REN-002": 120,
    "MEDX-ALG-003": 120,
}

PROFILE_DISTRIBUTIONS = {
    "MEDX-CHN-001": {"positive_count": 18, "missing_count": 12},
    "MEDX-REN-002": {"positive_count": 72, "missing_count": 18},
    "MEDX-ALG-003": {"positive_count": 60, "missing_count": 42},
}


@dataclass(slots=True)
class DatasetRecord:
    provenance: str
    source_type: str
    features: tuple[float, ...]
    label: float
    missing_evidence: bool

    def canonical(self) -> dict[str, object]:
        return {
            "provenance": self.provenance,
            "source_type": self.source_type,
            "features": list(self.features),
            "label": int(self.label),
            "missing_evidence": self.missing_evidence,
        }


@dataclass(slots=True)
class HospitalDataset:
    hospital_id: int
    hospital_code: str
    hospital_name: str
    deterministic_seed: int
    schema_version: str
    feature_names: list[str]
    records: list[DatasetRecord]
    manifest_hash: str
    train_features: np.ndarray
    train_labels: np.ndarray
    validation_features: np.ndarray
    validation_labels: np.ndarray
    sample_count: int
    workflow_derived_count: int
    synthetic_count: int
    class_distribution: dict[str, int]
    source_breakdown: dict[str, int]
    positive_rate: float
    missing_evidence_rate: float

    def summary(self) -> HospitalDatasetSummary:
        return HospitalDatasetSummary(
            hospital_id=self.hospital_id,
            hospital_code=self.hospital_code,
            hospital_name=self.hospital_name,
            deterministic_seed=self.deterministic_seed,
            schema_version=self.schema_version,
            dataset_manifest_hash=self.manifest_hash,
            workflow_derived_count=self.workflow_derived_count,
            synthetic_count=self.synthetic_count,
            total_count=self.sample_count,
            positive_rate=self.positive_rate,
            missing_evidence_rate=self.missing_evidence_rate,
            train_count=len(self.train_features),
            validation_count=len(self.validation_features),
            class_distribution=self.class_distribution,
            source_breakdown=self.source_breakdown,
        )


def _severity_flag(value: str) -> float:
    return 1.0 if value.upper() in {"HIGH", "CRITICAL"} else 0.0


def _workflow_features(evidence, prescription) -> tuple[tuple[float, ...], float, bool]:
    patient = prescription.patient
    medications = [item.medication.generic_name.lower() for item in prescription.items]
    interaction_tags: list[str] = []
    contraindication_tags: list[str] = []
    for item in prescription.items:
        interaction_tags.extend([entry.lower() for entry in item.medication.interaction_tags])
        contraindication_tags.extend([entry.lower() for entry in item.medication.contraindication_tags])
    diagnoses = [entry.lower() for entry in patient.diagnoses]
    risk_features = [entry.lower() for entry in evidence.risk_features]
    severity = str(evidence.medication_context.get("severity", "")).upper()
    pharmacist_action = str(evidence.pharmacist_action).lower()
    missing_evidence = "missing_information" in risk_features or evidence.outcome_label == LearningEvidenceLabel.INSUFFICIENT_EVIDENCE
    features = (
        1.0 if patient.age >= 65 else 0.0,
        1.0 if any("kidney" in entry or "ckd" in entry for entry in diagnoses + risk_features + interaction_tags + contraindication_tags) else 0.0,
        1.0 if any("hypertension" in entry for entry in diagnoses) else 0.0,
        1.0 if any("diabetes" in entry for entry in diagnoses) else 0.0,
        1.0 if len(patient.allergies) > 0 else 0.0,
        1.0
        if "warfarin" in [entry.lower() for entry in [med.get("name", "") for med in patient.active_medications]]
        or "anticoagulant" in interaction_tags
        else 0.0,
        1.0 if "ibuprofen" in medications or "nsaid" in interaction_tags else 0.0,
        1.0 if "amoxicillin" in medications or "beta-lactam" in interaction_tags else 0.0,
        1.0 if any(str(lab.get("name", "")).lower() == "egfr" for lab in patient.relevant_labs) else 0.0,
        1.0 if missing_evidence else 0.0,
        _severity_flag(severity),
        1.0 if "hold" in pharmacist_action or "request_modification" in pharmacist_action else 0.0,
        1.0 if evidence.near_miss_label else 0.0,
        1.0 if "dispense" in pharmacist_action else 0.0,
    )
    label = (
        1.0
        if evidence.outcome_label
        in {
            LearningEvidenceLabel.CONFIRMED_HARMFUL_PATTERN,
            LearningEvidenceLabel.PREVENTED_HARMFUL_PATTERN,
            LearningEvidenceLabel.INSUFFICIENT_EVIDENCE,
        }
        else 0.0
    )
    return features, label, missing_evidence


def _build_workflow_records(evidence_rows: list) -> tuple[list[DatasetRecord], dict[str, int]]:
    records: list[DatasetRecord] = []
    source_breakdown: dict[str, int] = {}
    for evidence in evidence_rows:
        prescription = evidence.prescription
        if prescription is None or prescription.patient is None or not prescription.items:
            continue
        features, label, missing = _workflow_features(evidence, prescription)
        records.append(
            DatasetRecord(
                provenance=WORKFLOW_PROVENANCE,
                source_type=evidence.source_type.value,
                features=features,
                label=label,
                missing_evidence=missing,
            )
        )
        source_breakdown[evidence.source_type.value] = source_breakdown.get(evidence.source_type.value, 0) + 1
    return records, source_breakdown


def _synthetic_case_for_profile(hospital_code: str, *, index: int, positive_count: int, missing_count: int, rng: Random) -> DatasetRecord:
    positive = index < positive_count
    missing = index < missing_count if hospital_code != "MEDX-CHN-001" else (index % 10 == 0 and index < missing_count * 2)
    elderly = 1.0 if hospital_code != "MEDX-ALG-003" else 0.0
    ckd = 1.0 if hospital_code == "MEDX-REN-002" else 0.0
    hypertension = 1.0 if hospital_code in {"MEDX-CHN-001", "MEDX-REN-002"} and index % 2 == 0 else 0.0
    diabetes = 1.0 if hospital_code == "MEDX-CHN-001" and index % 5 == 0 else 0.0
    allergy = 1.0 if hospital_code == "MEDX-ALG-003" else 0.0
    anticoagulant = 1.0 if hospital_code == "MEDX-REN-002" and index % 3 != 0 else 0.0
    nsaid = 1.0 if hospital_code in {"MEDX-CHN-001", "MEDX-REN-002"} and positive else 0.0
    beta_lactam = 1.0 if hospital_code == "MEDX-ALG-003" and index % 2 == 0 else 0.0
    renal_risk = 1.0 if ckd and (positive or missing) else 0.0
    high_severity = 1.0 if positive or missing else 0.0
    pharmacist_hold = 1.0 if positive and hospital_code != "MEDX-CHN-001" else 0.0
    near_miss = 1.0 if positive and hospital_code == "MEDX-REN-002" and index % 4 == 0 else 0.0
    dispense = 1.0 if not positive and not missing else 0.0

    if hospital_code == "MEDX-CHN-001" and not positive:
        elderly = 1.0 if index % 11 == 0 else 0.0
        ckd = 1.0 if index % 23 == 0 else 0.0
        renal_risk = 1.0 if ckd and nsaid else 0.0

    if hospital_code == "MEDX-ALG-003":
        elderly = 1.0 if index % 17 == 0 else 0.0
        ckd = 1.0 if index % 19 == 0 else 0.0
        renal_risk = 1.0 if ckd and missing else 0.0
        pharmacist_hold = 1.0 if positive else 0.0
        near_miss = 0.0

    if not positive:
        pharmacist_hold = 1.0 if missing and hospital_code != "MEDX-CHN-001" else 0.0
        near_miss = 0.0

    feature_vector = (
        elderly,
        ckd,
        hypertension,
        diabetes,
        allergy,
        anticoagulant,
        nsaid,
        beta_lactam,
        renal_risk,
        1.0 if missing else 0.0,
        high_severity,
        pharmacist_hold,
        near_miss,
        dispense,
    )
    source_type = "SYNTHETIC_ESCALATION" if positive else "SYNTHETIC_ROUTINE"
    if missing:
        source_type = "SYNTHETIC_MISSING_EVIDENCE"
    return DatasetRecord(
        provenance=SYNTHETIC_PROVENANCE,
        source_type=source_type,
        features=feature_vector,
        label=1.0 if positive or missing else 0.0,
        missing_evidence=missing,
    )


def _build_synthetic_records(hospital_code: str, deterministic_seed: int) -> list[DatasetRecord]:
    if hospital_code not in PROFILE_DISTRIBUTIONS:
        return []
    synthetic_count = SYNTHETIC_CASES_BY_HOSPITAL.get(hospital_code, 120)
    distribution = PROFILE_DISTRIBUTIONS[hospital_code]
    rng = Random(deterministic_seed * 10 + synthetic_count)
    return [
        _synthetic_case_for_profile(
            hospital_code,
            index=index,
            positive_count=distribution["positive_count"],
            missing_count=distribution["missing_count"],
            rng=rng,
        )
        for index in range(synthetic_count)
    ]


def _manifest_hash(*, hospital_code: str, deterministic_seed: int, records: list[DatasetRecord], split_indices: list[int]) -> str:
    payload = {
        "hospital_code": hospital_code,
        "schema_version": FEATURE_SCHEMA_VERSION,
        "synthetic_dataset_version": SYNTHETIC_DATASET_VERSION,
        "deterministic_seed": deterministic_seed,
        "feature_names": FEATURE_NAMES,
        "split_indices": split_indices,
        "records": [record.canonical() for record in records],
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def build_hospital_dataset(hospital, evidence_rows: list, *, base_seed: int) -> HospitalDataset:
    deterministic_seed = base_seed + (hospital.id * 1_003)
    workflow_records, workflow_source_breakdown = _build_workflow_records(evidence_rows)
    synthetic_records = _build_synthetic_records(hospital.code, deterministic_seed)
    records = workflow_records + synthetic_records

    indices = list(range(len(records)))
    Random(deterministic_seed).shuffle(indices)
    split = max(1, int(len(indices) * 0.85)) if indices else 0
    if len(indices) > 1 and split >= len(indices):
        split = len(indices) - 1
    train_indices = indices[:split]
    validation_indices = indices[split:] if split < len(indices) else indices[-1:]
    if not validation_indices and train_indices:
        validation_indices = train_indices[-1:]

    features = np.array([record.features for record in records], dtype=np.float32) if records else np.zeros((0, len(FEATURE_NAMES)), dtype=np.float32)
    labels = np.array([record.label for record in records], dtype=np.float32) if records else np.zeros((0,), dtype=np.float32)
    train_features = features[train_indices] if len(features) else np.zeros((0, len(FEATURE_NAMES)), dtype=np.float32)
    train_labels = labels[train_indices] if len(labels) else np.zeros((0,), dtype=np.float32)
    validation_features = features[validation_indices] if len(features) else np.zeros((0, len(FEATURE_NAMES)), dtype=np.float32)
    validation_labels = labels[validation_indices] if len(labels) else np.zeros((0,), dtype=np.float32)

    class_distribution = {
        "escalate_or_abstain": int(labels.sum()) if len(labels) else 0,
        "routine_or_safe": int(len(labels) - int(labels.sum())) if len(labels) else 0,
    }
    workflow_derived_count = len(workflow_records)
    synthetic_count = len(synthetic_records)
    source_breakdown = dict(workflow_source_breakdown)
    source_breakdown[SYNTHETIC_PROVENANCE] = synthetic_count
    positive_rate = float(labels.mean()) if len(labels) else 0.0
    missing_evidence_rate = (
        float(sum(1 for record in records if record.missing_evidence)) / float(len(records))
        if records
        else 0.0
    )
    manifest_hash = _manifest_hash(
        hospital_code=hospital.code,
        deterministic_seed=deterministic_seed,
        records=records,
        split_indices=train_indices + [-1] + validation_indices,
    )

    return HospitalDataset(
        hospital_id=hospital.id,
        hospital_code=hospital.code,
        hospital_name=hospital.name,
        deterministic_seed=deterministic_seed,
        schema_version=FEATURE_SCHEMA_VERSION,
        feature_names=list(FEATURE_NAMES),
        records=records,
        manifest_hash=manifest_hash,
        train_features=train_features,
        train_labels=train_labels,
        validation_features=validation_features,
        validation_labels=validation_labels,
        sample_count=len(records),
        workflow_derived_count=workflow_derived_count,
        synthetic_count=synthetic_count,
        class_distribution=class_distribution,
        source_breakdown=source_breakdown,
        positive_rate=positive_rate,
        missing_evidence_rate=missing_evidence_rate,
    )
