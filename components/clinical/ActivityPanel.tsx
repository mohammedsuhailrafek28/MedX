import Link from "next/link";
import { Tag } from "@/components/clinical/Tag";
import type { ClinicalTagTone } from "@/lib/clinical-ui";

export type ActivityItem = {
  id: number | string;
  title: string;
  subtitle?: string;
  statusTag?: { tone: ClinicalTagTone; label: string };
  href?: string;
};

/**
 * Compact, capped activity/audit list for a workspace side panel — a
 * handful of the most recent real events with a link into the full record
 * (Agent Trace / audit timeline) instead of the complete history rendered
 * inline. See CLAUDE.md "Right contextual panel" / "recent activity".
 */
export function ActivityPanel({
  items,
  maxVisible = 4,
  viewAllHref,
  viewAllLabel = "View all",
  emptyLabel = "No activity recorded yet.",
}: {
  items: ActivityItem[];
  maxVisible?: number;
  viewAllHref?: string;
  viewAllLabel?: string;
  emptyLabel?: string;
}) {
  const visible = items.slice(0, maxVisible);

  if (items.length === 0) {
    return <p className="text-sm text-clinical-muted">{emptyLabel}</p>;
  }

  return (
    <div className="space-y-2">
      {visible.map((item) => {
        const row = (
          <div className="rounded-[10px] border border-clinical-border bg-clinical-canvas px-3 py-2.5 transition hover:border-clinical-blue/30">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate text-sm font-medium text-clinical-ink">{item.title}</p>
              {item.statusTag ? <Tag tone={item.statusTag.tone}>{item.statusTag.label}</Tag> : null}
            </div>
            {item.subtitle ? <p className="mt-0.5 truncate text-xs text-clinical-muted">{item.subtitle}</p> : null}
          </div>
        );
        return item.href ? (
          <Link key={item.id} href={item.href} className="block">
            {row}
          </Link>
        ) : (
          <div key={item.id}>{row}</div>
        );
      })}
      {viewAllHref && items.length > 0 ? (
        <Link href={viewAllHref} className="inline-flex text-xs font-semibold text-clinical-blue hover:underline">
          {viewAllLabel}
        </Link>
      ) : null}
    </div>
  );
}
