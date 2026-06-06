import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import type { Metric } from "@/lib/data";

export function MetricCard({ metric }: { metric: Metric }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-white/60">{metric.label}</p>
        <Badge tone={metric.tone}>{metric.tone}</Badge>
      </div>
      <p className="text-3xl font-black tracking-normal text-white">{metric.value}</p>
      <p className="mt-3 text-sm leading-6 text-white/65">{metric.detail}</p>
    </Card>
  );
}
