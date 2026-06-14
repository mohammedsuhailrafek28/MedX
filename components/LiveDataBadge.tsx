"use client";

import { Badge } from "@/components/Badge";
import type { DataStatus } from "@/lib/platform-api";

export function LiveDataBadge({ status }: { status: DataStatus }) {
  return <Badge tone={status === "Live backend" ? "mint" : "amber"}>{status}</Badge>;
}
