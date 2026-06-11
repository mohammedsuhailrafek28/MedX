export type WorkspaceStatus = "Active" | "Healthy" | "Research" | "Experimental";

export type WorkspaceMember = {
  name: string;
  role: "Hospital" | "Research Lab" | "University" | "Startup Partner";
};

export type WorkspaceModel = {
  name: string;
  evidence: string;
  explainability: string;
  privacyStrength: string;
  researchStatus: string;
  quality: string;
};

export type WorkspaceCollaboration = {
  title: string;
  description: string;
  activity: string;
};

export type Workspace = {
  slug: string;
  name: string;
  status: WorkspaceStatus;
  description: string;
  members: WorkspaceMember[];
  models: WorkspaceModel[];
  collaborations: WorkspaceCollaboration[];
  evidenceReports: number;
  privacyStatus: string;
  timeline: string[];
  readiness: string;
};

export const workspaces: Workspace[] = [
  {
    slug: "apollo",
    name: "Apollo Workspace",
    status: "Active",
    description:
      "A hospital-led workspace for chest imaging model review, evidence reports, privacy settings, and shared progress.",
    members: [
      { name: "Apollo Chennai", role: "Hospital" },
      { name: "Apollo Hyderabad", role: "Hospital" },
      { name: "Apollo Delhi", role: "Hospital" }
    ],
    models: [
      {
        name: "Pneumonia Detection v1.4",
        evidence: "Available",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Research review",
        quality: "Improving"
      },
      {
        name: "Chest X-Ray Foundation Model",
        evidence: "Available",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Research foundation",
        quality: "Stable"
      },
      {
        name: "Retina Screening v2",
        evidence: "Pending",
        explainability: "Planned",
        privacyStrength: "Workspace controlled",
        researchStatus: "Early review",
        quality: "Pending"
      }
    ],
    collaborations: [
      {
        title: "Chest imaging evidence review",
        description: "Partner hospitals review model quality and limitations without sharing raw patient data.",
        activity: "Evidence report generated"
      },
      {
        title: "Explainability review",
        description: "Clinical reviewers inspect explanation availability before any readiness discussion.",
        activity: "Shared progress updated"
      }
    ],
    evidenceReports: 7,
    privacyStatus: "Patient data remains inside institutions",
    timeline: [
      "Apollo Chennai joined workspace",
      "Apollo Hyderabad added model review notes",
      "Evidence report generated",
      "Model quality improved",
      "Shared progress updated"
    ],
    readiness: "Research foundation"
  },
  {
    slug: "aiims-research",
    name: "AIIMS Research Workspace",
    status: "Research",
    description: "A research-led workspace for academic collaboration, model evidence, and readiness review.",
    members: [
      { name: "AIIMS Delhi", role: "Research Lab" },
      { name: "University Imaging Group", role: "University" },
      { name: "Clinical AI Fellows", role: "Research Lab" }
    ],
    models: [
      {
        name: "Chest X-Ray Foundation Model",
        evidence: "Available",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Research review",
        quality: "Stable"
      },
      {
        name: "Pneumonia Detection v1.4",
        evidence: "Available",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Research-only",
        quality: "Improving"
      }
    ],
    collaborations: [
      {
        title: "Academic model review",
        description: "Researchers compare evidence reports and limitations across participating institutions.",
        activity: "Research update completed"
      },
      {
        title: "Readiness discussion",
        description: "Teams document privacy, evidence, and clinical validation gaps before product claims.",
        activity: "Readiness notes updated"
      }
    ],
    evidenceReports: 5,
    privacyStatus: "Privacy-preserving collaboration",
    timeline: [
      "AIIMS Research Workspace created",
      "University reviewer added evidence notes",
      "Research update completed",
      "Decision threshold limitation documented"
    ],
    readiness: "Research-only"
  },
  {
    slug: "fortis-network",
    name: "Fortis Network",
    status: "Healthy",
    description: "A multi-hospital workspace focused on shared evidence, privacy readiness, and collaboration health.",
    members: [
      { name: "Fortis Gurgaon", role: "Hospital" },
      { name: "Fortis Mumbai", role: "Hospital" },
      { name: "HealthAI Startup Partner", role: "Startup Partner" }
    ],
    models: [
      {
        name: "Retina Screening v2",
        evidence: "Pending",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Experimental",
        quality: "Early"
      },
      {
        name: "Pneumonia Detection v1.4",
        evidence: "Available",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Research review",
        quality: "Improving"
      }
    ],
    collaborations: [
      {
        title: "Hospital network participation",
        description: "Partner sites contribute to shared model review while data remains local.",
        activity: "Contribution activity updated"
      },
      {
        title: "Evidence generation pilot",
        description: "Administrators review evidence reports and privacy status before broader rollout discussions.",
        activity: "Evidence report generated"
      }
    ],
    evidenceReports: 6,
    privacyStatus: "High privacy strength",
    timeline: [
      "Fortis Network opened",
      "Startup partner added explainability review",
      "Evidence report generated",
      "Collaboration health improved"
    ],
    readiness: "Experimental"
  },
  {
    slug: "mayo-collaborative-lab",
    name: "Mayo Collaborative Lab",
    status: "Experimental",
    description: "A collaborative lab space for early model review, explanation evidence, and readiness exploration.",
    members: [
      { name: "Mayo Research Group", role: "Research Lab" },
      { name: "Clinical Imaging University", role: "University" },
      { name: "CareAI Studio", role: "Startup Partner" }
    ],
    models: [
      {
        name: "Brain MRI Classifier",
        evidence: "Pending",
        explainability: "Planned",
        privacyStrength: "Institution-controlled",
        researchStatus: "Early research",
        quality: "Pending"
      },
      {
        name: "Chest X-Ray Foundation Model",
        evidence: "Available",
        explainability: "Available",
        privacyStrength: "High",
        researchStatus: "Research foundation",
        quality: "Stable"
      }
    ],
    collaborations: [
      {
        title: "Early research partnership",
        description: "Teams explore shared model review patterns before clinical or deployment claims.",
        activity: "Shared progress updated"
      },
      {
        title: "Evidence review preparation",
        description: "Researchers prepare evidence reports for future institutional review.",
        activity: "Readiness status updated"
      }
    ],
    evidenceReports: 4,
    privacyStatus: "Institution-controlled",
    timeline: [
      "Collaborative lab proposed",
      "Model registry created",
      "Evidence review prepared",
      "Shared progress updated"
    ],
    readiness: "Research foundation"
  }
];

export function getWorkspace(slug: string) {
  return workspaces.find((workspace) => workspace.slug === slug);
}

export type ModelHealth = "Healthy" | "Monitoring" | "Experimental" | "Research Only" | "Retired";
export type ModelHealthSignal = "Stable" | "Monitoring" | "Needs Review" | "Research Only";
export type DriftSeverity = "Low" | "Moderate" | "High";

export type RegistryModel = {
  slug: string;
  name: string;
  status: ModelHealth;
  evidence: string;
  explainability: string;
  privacyStrength: string;
  researchStatus: string;
  qualityScore: string;
  lastUpdated: string;
  version: string;
  overview: string;
  readiness: string;
  demoGenerated?: boolean;
  timeline: string[];
  explanationDemo: ExplainabilityDemo;
  monitoringDemo: ModelMonitoringDemo;
};

export type ExplainabilityDemo = {
  prediction: string;
  confidence: string;
  status: "Demonstration only";
  highlightedRegion: string;
  evidenceReport: string;
  privacyStatus: string;
};

export type InstitutionDrift = {
  institution: string;
  driftPercentage: number;
  severity: DriftSeverity;
  recommendation: string;
};

export type ModelMonitoringDemo = {
  status: "Monitoring";
  overallHealth: string;
  lastChecked: string;
  healthStatus: ModelHealthSignal;
  driftSignals: string[];
  institutionDrift: InstitutionDrift[];
  timeline: string[];
  suggestedActions: string[];
};

export const models: RegistryModel[] = [
  {
    slug: "pneumonia-detection-v1-4",
    name: "Pneumonia Detection v1.4",
    status: "Healthy",
    evidence: "Available",
    explainability: "Available",
    privacyStrength: "High",
    researchStatus: "Research review",
    qualityScore: "82",
    lastUpdated: "2026-06-06",
    version: "v1.4",
    overview: "A chest imaging model under research review with evidence reports and explanation support.",
    readiness: "Research foundation",
    timeline: ["v1.2", "Evidence generated", "Explainability enabled", "Privacy improvements added", "v1.4 released"],
    explanationDemo: {
      prediction: "Pneumonia signal detected",
      confidence: "91%",
      status: "Demonstration only",
      highlightedRegion: "Upper-right lung region",
      evidenceReport: "ChestMNIST benchmark evidence available",
      privacyStatus: "High privacy strength"
    },
    monitoringDemo: {
      status: "Monitoring",
      overallHealth: "Stable with warnings",
      lastChecked: "Demo timestamp: 2026-06-06 23:20 IST",
      healthStatus: "Monitoring",
      driftSignals: [
        "Data distribution shift",
        "Performance trend",
        "Institution variation",
        "Prediction confidence drift",
        "Explainability consistency"
      ],
      institutionDrift: [
        {
          institution: "Apollo Chennai",
          driftPercentage: 8,
          severity: "Low",
          recommendation: "Continue routine evidence review."
        },
        {
          institution: "Apollo Hyderabad",
          driftPercentage: 18,
          severity: "Moderate",
          recommendation: "Review new incoming data before next model update."
        },
        {
          institution: "AIIMS Delhi",
          driftPercentage: 12,
          severity: "Moderate",
          recommendation: "Compare recent cases against the last stable version."
        },
        {
          institution: "Fortis Mumbai",
          driftPercentage: 24,
          severity: "High",
          recommendation: "Escalate for human review and generate an evidence report."
        }
      ],
      timeline: [
        "Distribution shift detected",
        "Evidence report generated",
        "Human review recommended",
        "Model update scheduled"
      ],
      suggestedActions: [
        "Review recent institution data",
        "Generate evidence report",
        "Compare against last stable version",
        "Schedule retraining",
        "Escalate for human review"
      ]
    }
  },
  {
    slug: "pneumonia-detection-v1-5",
    name: "Pneumonia Detection v1.5",
    status: "Experimental",
    evidence: "Pending",
    explainability: "Available",
    privacyStrength: "High",
    researchStatus: "Early Stage",
    qualityScore: "72%",
    lastUpdated: "2026-06-11",
    version: "v1.5",
    overview:
      "A newly initialized chest X-ray research model profile for multi-institution collaboration and governance review.",
    readiness: "Early Stage",
    demoGenerated: true,
    timeline: [
      "Model profile initialized",
      "Privacy layer prepared",
      "Explainability modules registered",
      "Evidence container created",
      "Human review recommended"
    ],
    explanationDemo: {
      prediction: "Pneumonia research signal pending review",
      confidence: "72%",
      status: "Demonstration only",
      highlightedRegion: "Chest X-ray region pending technical review",
      evidenceReport: "Evidence container created; benchmark evidence pending",
      privacyStatus: "Standard federated learning; raw data movement not indicated"
    },
    monitoringDemo: {
      status: "Monitoring",
      overallHealth: "Healthy research profile",
      lastChecked: "Demo timestamp: 2026-06-11 00:00 IST",
      healthStatus: "Stable",
      driftSignals: [
        "Evidence container status",
        "Privacy layer status",
        "Explainability module registration",
        "Institution collaboration readiness",
        "Human review status"
      ],
      institutionDrift: [
        {
          institution: "Apollo Chennai",
          driftPercentage: 6,
          severity: "Low",
          recommendation: "Proceed with technical review before evidence claims."
        },
        {
          institution: "Apollo Hyderabad",
          driftPercentage: 7,
          severity: "Low",
          recommendation: "Attach validation artifacts before readiness advancement."
        },
        {
          institution: "Apollo Delhi",
          driftPercentage: 5,
          severity: "Low",
          recommendation: "Confirm local review workflow."
        },
        {
          institution: "Fortis Mumbai",
          driftPercentage: 8,
          severity: "Low",
          recommendation: "Prepare cross-institution evidence package."
        }
      ],
      timeline: [
        "Workspace initialized",
        "Privacy layer prepared",
        "Explainability modules registered",
        "Human review recommended"
      ],
      suggestedActions: [
        "Perform independent validation",
        "Run calibration study",
        "Document privacy workflow",
        "Schedule clinician review",
        "Generate evidence package"
      ]
    }
  },
  {
    slug: "chest-xray-foundation-model",
    name: "Chest X-Ray Foundation Model",
    status: "Monitoring",
    evidence: "Available",
    explainability: "Available",
    privacyStrength: "High",
    researchStatus: "Research foundation",
    qualityScore: "79",
    lastUpdated: "2026-06-06",
    version: "v2.1",
    overview: "A foundation model concept for chest imaging research and shared evidence review.",
    readiness: "Research foundation",
    timeline: ["v1.8", "Evidence report generated", "Privacy review completed", "Shared progress updated", "v2.1 released"],
    explanationDemo: {
      prediction: "Chest imaging pattern highlighted",
      confidence: "84%",
      status: "Demonstration only",
      highlightedRegion: "Central chest region",
      evidenceReport: "Research evidence available",
      privacyStatus: "High privacy strength"
    },
    monitoringDemo: {
      status: "Monitoring",
      overallHealth: "Stable with warnings",
      lastChecked: "Demo timestamp: 2026-06-06 23:20 IST",
      healthStatus: "Monitoring",
      driftSignals: [
        "Data distribution shift",
        "Performance trend",
        "Institution variation",
        "Prediction confidence drift",
        "Explainability consistency"
      ],
      institutionDrift: [
        {
          institution: "Apollo Chennai",
          driftPercentage: 10,
          severity: "Low",
          recommendation: "Continue routine evidence review."
        },
        {
          institution: "Apollo Hyderabad",
          driftPercentage: 15,
          severity: "Moderate",
          recommendation: "Review new incoming data before the next model update."
        },
        {
          institution: "AIIMS Delhi",
          driftPercentage: 9,
          severity: "Low",
          recommendation: "Keep monitoring confidence trends."
        },
        {
          institution: "Fortis Mumbai",
          driftPercentage: 21,
          severity: "High",
          recommendation: "Generate an evidence report and request human review."
        }
      ],
      timeline: [
        "Confidence pattern changed",
        "Evidence report generated",
        "Human review recommended",
        "Model update scheduled"
      ],
      suggestedActions: [
        "Review recent institution data",
        "Generate evidence report",
        "Compare against last stable version",
        "Schedule retraining",
        "Escalate for human review"
      ]
    }
  },
  {
    slug: "retina-screening-v2",
    name: "Retina Screening v2",
    status: "Experimental",
    evidence: "Pending",
    explainability: "Available",
    privacyStrength: "High",
    researchStatus: "Experimental",
    qualityScore: "Early",
    lastUpdated: "2026-06-04",
    version: "v2.0",
    overview: "An early retinal screening model concept for workspace-level review.",
    readiness: "Experimental",
    timeline: ["v1.7", "Explainability enabled", "Evidence review planned", "Privacy review added", "v2.0 proposed"],
    explanationDemo: {
      prediction: "Retinal screening signal highlighted",
      confidence: "78%",
      status: "Demonstration only",
      highlightedRegion: "Macula-adjacent region",
      evidenceReport: "Evidence review pending",
      privacyStatus: "High privacy strength"
    },
    monitoringDemo: {
      status: "Monitoring",
      overallHealth: "Needs research review",
      lastChecked: "Demo timestamp: 2026-06-06 23:20 IST",
      healthStatus: "Needs Review",
      driftSignals: [
        "Data distribution shift",
        "Performance trend",
        "Institution variation",
        "Prediction confidence drift",
        "Explainability consistency"
      ],
      institutionDrift: [
        {
          institution: "Apollo Chennai",
          driftPercentage: 16,
          severity: "Moderate",
          recommendation: "Review recent institution data before broader use."
        },
        {
          institution: "Apollo Hyderabad",
          driftPercentage: 22,
          severity: "High",
          recommendation: "Escalate for human review."
        },
        {
          institution: "AIIMS Delhi",
          driftPercentage: 14,
          severity: "Moderate",
          recommendation: "Compare against the last stable version."
        },
        {
          institution: "Fortis Mumbai",
          driftPercentage: 20,
          severity: "High",
          recommendation: "Generate evidence report before next model update."
        }
      ],
      timeline: [
        "Institution variation increased",
        "Evidence report requested",
        "Human review recommended",
        "Model update paused"
      ],
      suggestedActions: [
        "Review recent institution data",
        "Generate evidence report",
        "Compare against last stable version",
        "Schedule retraining",
        "Escalate for human review"
      ]
    }
  },
  {
    slug: "brain-mri-foundation-model",
    name: "Brain MRI Foundation Model",
    status: "Research Only",
    evidence: "Pending",
    explainability: "Planned",
    privacyStrength: "Institution-controlled",
    researchStatus: "Research only",
    qualityScore: "Pending",
    lastUpdated: "2026-06-02",
    version: "v0.8",
    overview: "A research-only model concept for MRI collaboration planning.",
    readiness: "Research-only",
    timeline: ["v0.5", "Workspace created", "Evidence plan drafted", "Explainability planned", "v0.8 reviewed"],
    explanationDemo: {
      prediction: "MRI review signal unavailable",
      confidence: "Unavailable",
      status: "Demonstration only",
      highlightedRegion: "Demo not available",
      evidenceReport: "Evidence plan drafted",
      privacyStatus: "Institution-controlled"
    },
    monitoringDemo: {
      status: "Monitoring",
      overallHealth: "Research only",
      lastChecked: "Demo timestamp: 2026-06-06 23:20 IST",
      healthStatus: "Research Only",
      driftSignals: [
        "Data distribution shift",
        "Performance trend",
        "Institution variation",
        "Prediction confidence drift",
        "Explainability consistency"
      ],
      institutionDrift: [
        {
          institution: "Apollo Chennai",
          driftPercentage: 0,
          severity: "Low",
          recommendation: "Monitoring demo only; no active model review."
        },
        {
          institution: "Apollo Hyderabad",
          driftPercentage: 0,
          severity: "Low",
          recommendation: "Monitoring demo only; no active model review."
        },
        {
          institution: "AIIMS Delhi",
          driftPercentage: 0,
          severity: "Low",
          recommendation: "Monitoring demo only; no active model review."
        },
        {
          institution: "Fortis Mumbai",
          driftPercentage: 0,
          severity: "Low",
          recommendation: "Monitoring demo only; no active model review."
        }
      ],
      timeline: [
        "Research workspace created",
        "Evidence plan drafted",
        "Monitoring demo prepared",
        "Human review required before readiness claims"
      ],
      suggestedActions: [
        "Review recent institution data",
        "Generate evidence report",
        "Compare against last stable version",
        "Schedule retraining",
        "Escalate for human review"
      ]
    }
  },
  {
    slug: "sepsis-risk-predictor",
    name: "Sepsis Risk Predictor",
    status: "Monitoring",
    evidence: "Pending",
    explainability: "Planned",
    privacyStrength: "Workspace controlled",
    researchStatus: "Concept review",
    qualityScore: "Pending",
    lastUpdated: "2026-06-01",
    version: "v0.3",
    overview: "A concept-stage risk model placeholder for future healthcare AI collaboration.",
    readiness: "Concept",
    timeline: ["v0.1", "Clinical review requested", "Evidence requirements listed", "Privacy review pending", "v0.3 drafted"],
    explanationDemo: {
      prediction: "Risk pattern review unavailable",
      confidence: "Unavailable",
      status: "Demonstration only",
      highlightedRegion: "Demo not available",
      evidenceReport: "Evidence requirements listed",
      privacyStatus: "Workspace controlled"
    },
    monitoringDemo: {
      status: "Monitoring",
      overallHealth: "Needs review before evidence claims",
      lastChecked: "Demo timestamp: 2026-06-06 23:20 IST",
      healthStatus: "Needs Review",
      driftSignals: [
        "Data distribution shift",
        "Performance trend",
        "Institution variation",
        "Prediction confidence drift",
        "Explainability consistency"
      ],
      institutionDrift: [
        {
          institution: "Apollo Chennai",
          driftPercentage: 19,
          severity: "Moderate",
          recommendation: "Review recent institution data."
        },
        {
          institution: "Apollo Hyderabad",
          driftPercentage: 25,
          severity: "High",
          recommendation: "Escalate for human review."
        },
        {
          institution: "AIIMS Delhi",
          driftPercentage: 17,
          severity: "Moderate",
          recommendation: "Generate evidence report before any readiness discussion."
        },
        {
          institution: "Fortis Mumbai",
          driftPercentage: 13,
          severity: "Moderate",
          recommendation: "Compare against last stable version."
        }
      ],
      timeline: [
        "Monitoring signal prepared",
        "Evidence requirements listed",
        "Human review recommended",
        "Readiness discussion paused"
      ],
      suggestedActions: [
        "Review recent institution data",
        "Generate evidence report",
        "Compare against last stable version",
        "Schedule retraining",
        "Escalate for human review"
      ]
    }
  }
];

export function getModel(slug: string) {
  return models.find((model) => model.slug === slug);
}

export function getExplainabilityDemo(slug: string) {
  return getModel(slug)?.explanationDemo;
}

export function getMonitoringDemo(slug: string) {
  return getModel(slug)?.monitoringDemo;
}

export function classifyDriftSeverity(driftPercentage: number): DriftSeverity {
  if (driftPercentage >= 20) return "High";
  if (driftPercentage >= 12) return "Moderate";
  return "Low";
}

export function buildModelHealthSummary(sourceModels = models) {
  const summaryModels = sourceModels.filter((model) => !model.demoGenerated);
  const monitored = summaryModels.filter((model) => model.monitoringDemo.healthStatus !== "Research Only");
  const stable = summaryModels.filter((model) => model.monitoringDemo.healthStatus === "Stable").length;
  const needingReview = summaryModels.filter((model) => model.monitoringDemo.healthStatus === "Needs Review").length;
  const driftSignals = summaryModels.reduce(
    (total, model) =>
      total +
      model.monitoringDemo.institutionDrift.filter((institution) => institution.severity !== "Low").length,
    0
  );

  return {
    modelsMonitored: monitored.length,
    modelsStable: stable,
    modelsNeedingReview: needingReview,
    driftSignalsDetected: driftSignals
  };
}

export function buildMissionControlSummary(sourceWorkspaces = workspaces, sourceModels = models) {
  const modelHealth = buildModelHealthSummary(sourceModels);
  const activeInstitutions = new Set(sourceWorkspaces.flatMap((workspace) => workspace.members.map((member) => member.name)));
  const evidenceReports = sourceWorkspaces.reduce((total, workspace) => total + workspace.evidenceReports, 0);
  const sharedModels = new Set(
    sourceWorkspaces.flatMap((workspace) => workspace.models.map((workspaceModel) => workspaceModel.name))
  );

  return {
    activeInstitutions: activeInstitutions.size,
    collaborativeWorkspaces: sourceWorkspaces.length,
    sharedModels: sharedModels.size,
    evidenceReports,
    modelsUnderMonitoring: modelHealth.modelsMonitored,
    privacyStatus: sourceWorkspaces.length > 0 ? "High" : "Unavailable",
    stableModels: modelHealth.modelsStable,
    modelsNeedingReview: modelHealth.modelsNeedingReview,
    driftSignalsDetected: modelHealth.driftSignalsDetected
  };
}

export const missionControlEvidenceFeed = [
  "Benchmark completed",
  "Evidence report imported",
  "Decision threshold limitation documented",
  "Privacy budget recorded",
  "Model health review recommended"
];

export const hospitalAdminFlow = [
  "Create Workspace",
  "Invite Institutions",
  "Attach Models",
  "Review Privacy + Evidence",
  "Monitor Model Health",
  "Generate Reports"
];

export const researcherFlow = [
  "Research Hub",
  "Experiment Workspace",
  "Benchmarks",
  "Evidence Reports",
  "Calibration Analysis",
  "Documentation"
];

export const screenshotPlaceholders = [
  "Landing",
  "Mission Control",
  "Hospital Network",
  "Privacy Center",
  "Model Registry",
  "Explainability",
  "Monitoring",
  "Research Hub"
];

export const modelRegistryMetrics = [
  ["Total models", String(models.length)],
  ["Healthy models", String(models.filter((model) => model.status === "Healthy").length)],
  ["Research models", String(models.filter((model) => model.status === "Research Only" || model.researchStatus.toLowerCase().includes("research")).length)],
  ["Evidence reports", "12"],
  ["Explainability enabled", String(models.filter((model) => model.explainability === "Available").length)],
  ["Privacy status", "High"]
];

export const experimentCards = [
  {
    name: "Centralized Baseline",
    status: "Complete",
    completedRuns: "3/3",
    dataset: "ChestMNIST",
    seeds: "42, 123, 2026",
    evidenceReports: "Available",
    calibration: "Limitations documented"
  },
  {
    name: "FedAvg",
    status: "Complete",
    completedRuns: "3/3",
    dataset: "ChestMNIST",
    seeds: "42, 123, 2026",
    evidenceReports: "Available",
    calibration: "Limitations documented"
  },
  {
    name: "FedProx",
    status: "Complete",
    completedRuns: "3/3",
    dataset: "ChestMNIST",
    seeds: "42, 123, 2026",
    evidenceReports: "Available",
    calibration: "Limitations documented"
  },
  {
    name: "FedProx + DP",
    status: "Complete",
    completedRuns: "3/3",
    dataset: "ChestMNIST",
    seeds: "42, 123, 2026",
    evidenceReports: "Available",
    calibration: "Limitations documented"
  }
];

export const modelComparisonCards = [
  ["ROC-AUC", "Available"],
  ["F1", "Threshold-sensitive"],
  ["Privacy", "Available"],
  ["Explainability", "Available"],
  ["Evidence", "Reports available"],
  ["Research readiness", "Research foundation"]
];

export const collaborations = [
  {
    name: "Shared chest imaging study",
    partners: "3 institutions",
    purpose: "Evaluate model quality without moving patient data.",
    evidence: "Evidence reports available"
  },
  {
    name: "Explainability review group",
    partners: "Hospitals + researchers",
    purpose: "Review evidence cards, reports, and model limitations.",
    evidence: "Research reports available"
  },
  {
    name: "Privacy readiness pilot",
    partners: "Administrators + technical teams",
    purpose: "Track privacy, compliance, audit, and safety gaps before deployment claims.",
    evidence: "Gap tracker available"
  }
];

export const networkMetrics = [
  ["Active institutions", "4"],
  ["Shared models", "3"],
  ["Evidence reports", "12"],
  ["Participation rate", "86%"],
  ["Privacy status", "High"],
  ["Collaboration health", "Healthy"]
];

export const networkTimeline = [
  "Apollo contributed new data",
  "Evidence report generated",
  "Research update completed",
  "Model quality improved",
  "Shared progress updated"
];

export const privacyCenterItems = [
  "Raw patient data never leaves participating institutions.",
  "Additional privacy protection is available in the research foundation.",
  "Explanation evidence can be attached to model reviews.",
  "Model quality evidence is generated and preserved as reports.",
  "Compliance gaps are tracked honestly instead of being hidden."
];

export const privacyOverview = [
  ["Privacy Strength", "High"],
  ["Raw data movement", "None"],
  ["Institution control", "Preserved"],
  ["Evidence generated", "Available"],
  ["Compliance status", "Gap-tracked, not certified"]
];

export const privacyBudget = {
  label: "Privacy Budget",
  status: "Protected",
  epsilon: "ε = 4.2559",
  explanation: "Lower privacy budget usage means stronger privacy preservation. This is a research signal, not a medical compliance claim."
};

export const dataMovementSteps = [
  "Hospital A",
  "Hospital B",
  "Hospital C",
  "Only model updates move",
  "Global model improves"
];

export const trustControls = [
  "Data stays local",
  "Privacy budget tracked",
  "Evidence reports generated",
  "Explainability available",
  "Compliance gaps documented"
];

export const privacyClaimBoundaries = [
  "Not HIPAA/GDPR certified",
  "Not clinical deployment",
  "Not diagnostic software",
  "Not a replacement for medical governance"
];

export const productModules = [
  {
    title: "Workspaces",
    description: "Organization-style spaces for hospitals, research teams, models, evidence reports, and privacy settings."
  },
  {
    title: "Models",
    description: "A model registry that speaks in quality, explanation availability, evidence, and privacy readiness."
  },
  {
    title: "Privacy Center",
    description: "Plain-language privacy and readiness controls for non-technical healthcare teams."
  },
  {
    title: "Evidence",
    description: "Executive summaries, limitations, charts, evidence reports, and readiness status in one product surface."
  },
  {
    title: "Research Hub",
    description: "The full FedMed evidence portal for technical researchers and professors."
  }
];
