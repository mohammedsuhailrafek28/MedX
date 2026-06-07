import { Badge } from "@/components/Badge";
import { apiStatusLabel, apiStatusTone, type ApiSourceStatus } from "@/lib/api";

export function ApiStatusIndicator({ status, error }: { status: ApiSourceStatus; error?: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge tone={apiStatusTone(status)}>{apiStatusLabel(status)}</Badge>
      {error ? <span className="text-xs font-semibold text-white/45">{error}</span> : null}
    </div>
  );
}
