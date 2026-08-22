import { resolveMedxApiBase } from "@/lib/api-base";
import type { RegistryModel, Workspace, WorkspaceStatus } from "@/lib/product-platform";
import { models as fallbackModels, workspaces as fallbackWorkspaces } from "@/lib/product-platform";

export const MEDX_API_BASE = resolveMedxApiBase();

export type DataStatus = "Live backend" | "Local fallback";

export type ApiWorkspace = {
  id: number;
  slug: string;
  name: string;
  organization_type: string;
  description: string;
  status: string;
  privacy_status: string;
  evidence_count: number;
  model_count: number;
  created_at: string;
};

export type ApiHealthcareModel = {
  id: number;
  slug: string;
  name: string;
  version: string;
  modality: string;
  collaboration_type: string;
  workspace_id: number;
  status: string;
  evidence_status: string;
  explainability_status: string;
  privacy_status: string;
  monitoring_status: string;
  confidence: number;
  created_at: string;
};

export type ApiAuditEvent = {
  id: number;
  event_type: string;
  entity_type: string;
  entity_id: number;
  title: string;
  description: string;
  created_at: string;
};

export type MissionControlLiveSummary = {
  workspaces: number;
  models: number;
  artifacts: number;
  evidence_reviews: number;
  action_plans: number;
  audit_events: number;
  latest_audit: string[];
};

export type FetchResult<T> = {
  status: DataStatus;
  data: T;
  error?: string;
};

export type ResearchModelChoices = {
  modality: "ECG" | "Chest X-Ray";
  collaboration: "Single Institution" | "Multi Institution";
  privacy: "Standard Federated Learning" | "Differential Privacy";
  explainability: string[];
  workspace: "apollo" | "aiims-research" | "fortis-network";
};

export type WorkspaceFormValues = {
  name: string;
  organizationType: string;
  description: string;
  privacyStatus: string;
};

export async function fetchPlatformData<T>(
  path: string,
  fallback: T,
  options?: RequestInit,
  timeoutMs = 2500
): Promise<FetchResult<T>> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${MEDX_API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
    });

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    return { status: "Live backend", data: (await response.json()) as T };
  } catch (error) {
    return {
      status: "Local fallback",
      data: fallback,
      error: error instanceof Error ? error.message : "API unavailable",
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export function mapApiWorkspace(workspace: ApiWorkspace): Workspace {
  const fallback = fallbackWorkspaces.find((item) => item.slug === workspace.slug);

  return {
    slug: workspace.slug,
    name: workspace.name,
    status: normalizeWorkspaceStatus(workspace.status),
    description: workspace.description,
    members: fallback?.members ?? [{ name: workspace.name, role: "Hospital" }],
    models:
      fallback?.models ??
      Array.from({ length: Math.max(1, workspace.model_count) }, (_, index) => ({
        name: index === 0 ? "Workspace model registry" : `Workspace model ${index + 1}`,
        evidence: workspace.evidence_count > 0 ? "Available" : "Pending",
        explainability: "Available",
        privacyStrength: workspace.privacy_status,
        researchStatus: "Research review",
        quality: "Reviewable",
      })),
    collaborations: fallback?.collaborations ?? [
      {
        title: "Workspace collaboration",
        description: "Institutions review model evidence while patient data remains local.",
        activity: "Live backend record",
      },
    ],
    evidenceReports: workspace.evidence_count,
    privacyStatus: workspace.privacy_status,
    timeline: fallback?.timeline ?? ["Workspace created", "Evidence review available", "Human review required"],
    readiness: fallback?.readiness ?? "Research foundation",
  };
}

export function mapApiModel(model: ApiHealthcareModel): RegistryModel {
  const fallback = fallbackModels.find((item) => item.slug === model.slug);

  return {
    slug: model.slug,
    name: model.name.includes(model.version) ? model.name : `${model.name} ${model.version}`,
    status: normalizeModelStatus(model.status),
    evidence: model.evidence_status,
    explainability: model.explainability_status,
    privacyStrength: model.privacy_status,
    researchStatus: model.status === "Experimental" ? "Early Stage" : "Research review",
    qualityScore: `${model.confidence}%`,
    lastUpdated: model.created_at.slice(0, 10),
    version: model.version,
    overview:
      fallback?.overview ??
      `${model.modality} ${model.collaboration_type.toLowerCase()} research model profile connected to MedX evidence, privacy, and review workflows.`,
    readiness: fallback?.readiness ?? (model.status === "Experimental" ? "Early Stage" : "Research foundation"),
    demoGenerated: fallback?.demoGenerated ?? model.slug === "pneumonia-detection-v1-5",
    timeline: fallback?.timeline ?? [
      "Model registered",
      "Evidence container prepared",
      "Explainability status recorded",
      "Human review required",
    ],
    explanationDemo:
      fallback?.explanationDemo ??
      fallbackModels[0].explanationDemo,
    monitoringDemo:
      fallback?.monitoringDemo ??
      fallbackModels[0].monitoringDemo,
  };
}

export function mergeLiveModels(apiModels: ApiHealthcareModel[], fallback = fallbackModels): RegistryModel[] {
  const mapped = apiModels.map(mapApiModel);
  const liveSlugs = new Set(mapped.map((model) => model.slug));
  return [...mapped, ...fallback.filter((model) => !liveSlugs.has(model.slug))];
}

export function mergeLiveWorkspaces(apiWorkspaces: ApiWorkspace[], fallback = fallbackWorkspaces): Workspace[] {
  const mapped = apiWorkspaces.map(mapApiWorkspace);
  const liveSlugs = new Set(mapped.map((workspace) => workspace.slug));
  return [...mapped, ...fallback.filter((workspace) => !liveSlugs.has(workspace.slug))];
}

export function buildResearchModelPayload(choices: ResearchModelChoices) {
  const explainability = choices.explainability.length > 0 ? choices.explainability.join(" + ") : "Pending";
  const isChest = choices.modality === "Chest X-Ray";
  const version = isChest ? "v1.5" : "v1.0";
  const slug = isChest ? "pneumonia-detection-v1-5" : "ecg-research-model-v1";

  return {
    slug,
    name: isChest ? "Pneumonia Detection" : "ECG Research Model",
    version,
    modality: choices.modality,
    collaboration_type: choices.collaboration,
    workspace_slug: choices.workspace,
    status: "Experimental",
    evidence_status: "Pending",
    explainability_status: explainability,
    privacy_status: choices.privacy === "Differential Privacy" ? "Differential Privacy" : "Standard Federated Learning",
    monitoring_status: "Healthy",
    confidence: choices.privacy === "Differential Privacy" ? 69 : 72,
  };
}

export function buildWorkspacePayload(values: WorkspaceFormValues) {
  const slug = slugify(values.name);

  return {
    slug,
    name: values.name.trim(),
    organization_type: values.organizationType,
    description: values.description.trim(),
    status: "Active",
    privacy_status: values.privacyStatus,
    evidence_count: 0,
    model_count: 0,
  };
}

export function buildFallbackLiveSummary(): MissionControlLiveSummary {
  return {
    workspaces: fallbackWorkspaces.length,
    models: fallbackModels.length,
    artifacts: 0,
    evidence_reviews: 0,
    action_plans: 0,
    audit_events: 0,
    latest_audit: ["Local fallback data loaded"],
  };
}

function slugify(value: string) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "workspace";
}

function normalizeWorkspaceStatus(status: string): WorkspaceStatus {
  if (status === "Healthy" || status === "Research" || status === "Experimental") return status;
  return "Active";
}

function normalizeModelStatus(status: string): RegistryModel["status"] {
  if (
    status === "Healthy" ||
    status === "Monitoring" ||
    status === "Experimental" ||
    status === "Research Only" ||
    status === "Retired"
  ) {
    return status;
  }
  return "Experimental";
}
