const DEFAULT_MEDX_API_BASE = "http://127.0.0.1:8000";

export function normalizeApiBase(value: string | undefined | null) {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_MEDX_API_BASE;
  return trimmed.replace(/\/+$/, "");
}

export function resolveMedxApiBase() {
  return normalizeApiBase(process.env.NEXT_PUBLIC_MEDX_API_URL);
}
