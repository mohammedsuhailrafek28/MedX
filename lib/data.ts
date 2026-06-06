export type RoleKey = "admin" | "hospital" | "researcher";

export type Metric = {
  label: string;
  value: string;
  detail: string;
  tone: "mint" | "blue" | "amber" | "rose";
};

export type ComplianceGap = {
  key: string;
  title: string;
  status: "Research only" | "Partial" | "Blocked";
  detail: string;
  nextStep: string;
};

export type ResearchArtifact = {
  title: string;
  source: string;
  type: string;
  use: string;
  boundary: string;
};

export const productModules = [
  {
    title: "Landing",
    description: "Product narrative, FedMed proof, and clear claim boundaries."
  },
  {
    title: "Role Dashboard",
    description: "Admin, hospital, researcher, and compliance operating views."
  },
  {
    title: "FedMed Results",
    description: "Benchmark metrics, DP epsilon, and limitations from exported artifacts."
  },
  {
    title: "Artifact Explorer",
    description: "Reports, calibration notes, readiness analysis, and development diary."
  }
];

export const fedMedMetrics: Metric[] = [
  {
    label: "ROC-AUC",
    value: "0.59-0.63",
    detail: "Measured ChestMNIST research benchmark range from FedMed exports.",
    tone: "blue"
  },
  {
    label: "F1",
    value: "Low",
    detail: "Threshold-sensitive benchmark metric; calibration remains a visible caveat.",
    tone: "amber"
  },
  {
    label: "DP epsilon",
    value: "Available",
    detail: "Shown only when exported by FedMed differential privacy runs.",
    tone: "mint"
  },
  {
    label: "Clinical claim",
    value: "None",
    detail: "Research benchmark, not clinical validation or diagnostic evidence.",
    tone: "rose"
  }
];

export const roleViews: Record<RoleKey, string[]> = {
  admin: [
    "Organization and integration settings",
    "Governance queue for gap review",
    "Evidence source configuration"
  ],
  hospital: [
    "Participation readiness overview",
    "Local data boundary checklist",
    "Study status and evidence access"
  ],
  researcher: [
    "Benchmark and calibration evidence",
    "Research artifact explorer",
    "FedMed engine result summaries"
  ]
};

export const complianceGaps: ComplianceGap[] = [
  {
    key: "hipaa",
    title: "HIPAA gap status",
    status: "Research only",
    detail: "Readiness analysis exists, but compliance controls are not implemented or reviewed.",
    nextStep: "Map administrative, physical, and technical safeguards with qualified review."
  },
  {
    key: "gdpr",
    title: "GDPR gap status",
    status: "Research only",
    detail: "Privacy-preserving research architecture exists, but rights workflows are absent.",
    nextStep: "Define lawful basis, retention, DPIA, and data subject rights workflows."
  },
  {
    key: "clinical",
    title: "Clinical validation gap",
    status: "Blocked",
    detail: "ChestMNIST benchmarks are research evidence, not prospective clinical validation.",
    nextStep: "Design expert-reviewed validation before any clinical claims."
  },
  {
    key: "audit",
    title: "Audit trail gap",
    status: "Partial",
    detail: "FedMed telemetry exists; MedX still needs a product audit trail service.",
    nextStep: "Specify immutable events, retention, and review workflows."
  },
  {
    key: "security",
    title: "Security gap",
    status: "Partial",
    detail: "Security evidence exists in FedMed, but MedX needs product hardening.",
    nextStep: "Add auth, threat modeling, secrets handling, and deployment controls."
  }
];

export const researchArtifacts: ResearchArtifact[] = [
  {
    title: "ChestMNIST benchmark reports",
    source: "FedMed exported benchmark reports",
    type: "Benchmark report",
    use: "Results viewer and model comparison context",
    boundary: "Research benchmark only; not clinical validation."
  },
  {
    title: "Calibration analysis",
    source: "FedMed calibration docs and prediction artifacts",
    type: "Metric analysis",
    use: "Threshold and probability caveat display",
    boundary: "Calibration evidence depends on exported prediction artifacts."
  },
  {
    title: "Healthcare readiness gap analysis",
    source: "FedMed readiness documentation",
    type: "Readiness analysis",
    use: "Compliance gap tracker source material",
    boundary: "Gap analysis is not compliance certification."
  },
  {
    title: "Development diary",
    source: "FedMed engineering diary",
    type: "Engineering log",
    use: "Traceability and progress context",
    boundary: "Engineering notes are not regulated audit records."
  }
];
