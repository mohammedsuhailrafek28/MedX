import type { ImportedReport } from "@/lib/fedmed-artifacts";
import type {
  ExplainabilityDemo,
  ModelMonitoringDemo,
  RegistryModel,
  Workspace
} from "@/lib/product-platform";

export const API_BASE_URL = process.env.NEXT_PUBLIC_MEDX_API_URL ?? "http://localhost:8000";
export const DEFAULT_API_TIMEOUT_MS = 1200;

export type ApiSourceStatus = "connected" | "fallback" | "unavailable";

export type ApiError = {
  message: string;
  status?: number;
  code: "HTTP_ERROR" | "TIMEOUT" | "NETWORK_ERROR" | "INVALID_RESPONSE";
};

export type ApiResult<T> = {
  data: T;
  status: ApiSourceStatus;
  error: ApiError | null;
};

export type ApiArtifact = ImportedReport & {
  source: string;
  summary?: string;
};

export type ApiMissionControlSummary = {
  activeInstitutions: number;
  collaborativeWorkspaces: number;
  sharedModels: number;
  evidenceReports: number;
  modelsUnderMonitoring: number;
  privacyStatus: string;
  stableModels: number;
  modelsNeedingReview: number;
  driftSignalsDetected: number;
  claimBoundary: string;
};

export type ApiHealth = {
  status: string;
  service: string;
  claimBoundary: string;
};

export type ApiCollaboration = {
  name: string;
  partners: string;
  purpose: string;
  evidence: string;
};

export type ApiNetworkSurface = {
  metrics: Array<{ label: string; value: string }>;
  timeline: string[];
  globalModel: {
    status: string;
    evidence: string;
    privacy: string;
    explainability: string;
    readiness: string;
  };
};

export type ApiPrivacyCenterSurface = {
  overview: Array<{ label: string; value: string }>;
  budget: {
    label: string;
    status: string;
    epsilon: string;
    explanation: string;
  };
  dataMovementSteps: string[];
  trustControls: string[];
  claimBoundaries: string[];
};

export type ApiEvidenceSurface = {
  cards: Array<{ label: string; value: string; detail: string }>;
  strongestLimitation: string;
  reportSummary: string;
  claimBoundary: string;
};

export type ApiClaimsSurface = {
  claims: string[];
  nonClaims: string[];
  boundaries: Array<{ title: string; description: string }>;
};

export type ApiModelHealthSurface = {
  slug: string;
  modelName: string;
  monitoringDemo: ModelMonitoringDemo;
  claimBoundaries: string[];
};

export type ApiModelExplainabilitySurface = {
  slug: string;
  modelName: string;
  version: string;
  explanationDemo: ExplainabilityDemo;
  limits: string[];
};

type FetchOptions = {
  timeoutMs?: number;
  fetcher?: typeof fetch;
};

export async function getJson<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_API_TIMEOUT_MS;
  const fetcher = options.fetcher ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetcher(`${API_BASE_URL}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      throw {
        message: `MedX API request failed: ${response.status} ${response.statusText}`,
        status: response.status,
        code: "HTTP_ERROR" as const
      };
    }

    return (await response.json()) as T;
  } catch (error) {
    throw normalizeApiError(error);
  } finally {
    clearTimeout(timeout);
  }
}

export async function withApiFallback<T>(
  request: () => Promise<T>,
  fallback: T
): Promise<ApiResult<T>> {
  try {
    return {
      data: await request(),
      status: "connected",
      error: null
    };
  } catch (error) {
    return {
      data: fallback,
      status: "fallback",
      error: normalizeApiError(error)
    };
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (error instanceof DOMException && error.name === "AbortError") {
    return {
      message: "MedX API request timed out.",
      code: "TIMEOUT"
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      code: error.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR"
    };
  }

  return {
    message: "MedX API request failed for an unknown reason.",
    code: "NETWORK_ERROR"
  };
}

export function apiStatusLabel(resultStatus: ApiSourceStatus) {
  if (resultStatus === "connected") return "API connected";
  if (resultStatus === "fallback") return "Using local fallback data";
  return "API unavailable";
}

export function apiStatusTone(resultStatus: ApiSourceStatus) {
  if (resultStatus === "connected") return "mint";
  if (resultStatus === "fallback") return "amber";
  return "rose";
}

export function toMissionControlSummaryCards(summary: ApiMissionControlSummary) {
  return [
    ["Active institutions", String(summary.activeInstitutions)],
    ["Collaborative workspaces", String(summary.collaborativeWorkspaces)],
    ["Shared models", String(summary.sharedModels)],
    ["Evidence reports", String(summary.evidenceReports)],
    ["Models under monitoring", String(summary.modelsUnderMonitoring)],
    ["Privacy status", summary.privacyStatus]
  ];
}

export function apiArtifactToImportedReport(artifact: Partial<ApiArtifact>): ImportedReport {
  const slug = artifact.slug ?? "unknown-artifact";
  const title = artifact.title ?? "Unknown artifact";

  return {
    key: artifact.key ?? slug,
    slug,
    title,
    filename: artifact.filename ?? `${slug}.md`,
    artifactType: artifact.artifactType ?? "Research artifact",
    available: artifact.available ?? false,
    excerpt: artifact.excerpt ?? artifact.summary ?? "Artifact summary unavailable.",
    content: artifact.content ?? "",
    lastImported: artifact.lastImported ?? null,
    claimStatus: artifact.claimStatus ?? "Research artifact only; no clinical or compliance claim."
  };
}

export const medxApi = {
  health: (options?: FetchOptions) => getJson<ApiHealth>("/health", options),
  workspaces: (options?: FetchOptions) => getJson<Workspace[]>("/api/workspaces", options),
  workspace: (slug: string, options?: FetchOptions) => getJson<Workspace>(`/api/workspaces/${slug}`, options),
  models: (options?: FetchOptions) => getJson<RegistryModel[]>("/api/models", options),
  model: (slug: string, options?: FetchOptions) => getJson<RegistryModel>(`/api/models/${slug}`, options),
  artifacts: async (options?: FetchOptions) => {
    const artifacts = await getJson<ApiArtifact[]>("/api/artifacts", options);
    return artifacts.map(apiArtifactToImportedReport);
  },
  artifact: async (slug: string, options?: FetchOptions) => apiArtifactToImportedReport(await getJson<ApiArtifact>(`/api/artifacts/${slug}`, options)),
  auditLog: (options?: FetchOptions) => getJson<Array<Record<string, string>>>("/api/audit-log", options),
  missionControlSummary: (options?: FetchOptions) =>
    getJson<ApiMissionControlSummary>("/api/mission-control/summary", options),
  collaborations: (options?: FetchOptions) => getJson<ApiCollaboration[]>("/api/collaborations", options),
  collaborationsNetwork: (options?: FetchOptions) => getJson<ApiNetworkSurface>("/api/collaborations/network", options),
  privacyCenter: (options?: FetchOptions) => getJson<ApiPrivacyCenterSurface>("/api/privacy-center", options),
  evidence: (options?: FetchOptions) => getJson<ApiEvidenceSurface>("/api/evidence", options),
  claims: (options?: FetchOptions) => getJson<ApiClaimsSurface>("/api/claims", options),
  modelHealth: (modelSlug: string, options?: FetchOptions) =>
    getJson<ApiModelHealthSurface>(`/api/model-health/${modelSlug}`, options),
  modelExplainability: (modelSlug: string, options?: FetchOptions) =>
    getJson<ApiModelExplainabilitySurface>(`/api/model-explainability/${modelSlug}`, options)
};

function isApiError(error: unknown): error is ApiError {
  return Boolean(
    error &&
      typeof error === "object" &&
      "message" in error &&
      "code" in error &&
      typeof (error as ApiError).message === "string" &&
      typeof (error as ApiError).code === "string"
  );
}
