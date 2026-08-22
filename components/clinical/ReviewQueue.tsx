import Link from "next/link";
import { Tag } from "@/components/clinical/Tag";
import type { ClinicalTagTone } from "@/lib/clinical-ui";

export type ReviewQueueItem = {
  id: number | string;
  href: string;
  title: string;
  subtitle?: string;
  statusTag?: { tone: ClinicalTagTone; label: string };
  flagged?: boolean;
  active?: boolean;
};

/**
 * Compact, real patient/review queue for the left rail of a clinical
 * workspace — navigation between actual records via existing routes, not a
 * presentation-oriented numbered stepper. See CLAUDE.md "No left-side
 * stepper" / "Application-shell principle".
 */
export function ReviewQueue({ items, emptyLabel = "Nothing in the queue." }: { items: ReviewQueueItem[]; emptyLabel?: string }) {
  if (items.length === 0) {
    return <p className="px-3 py-4 text-sm text-clinical-muted">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={`block rounded-[10px] border px-3 py-2.5 transition ${
              item.active
                ? "border-clinical-blue bg-clinical-blue/5"
                : "border-transparent hover:border-clinical-border hover:bg-clinical-frost"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className={`truncate text-sm font-semibold ${item.active ? "text-clinical-blue" : "text-clinical-ink"}`}>{item.title}</p>
              {item.flagged ? <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-clinical-critical" /> : null}
            </div>
            {item.subtitle ? <p className="mt-0.5 truncate text-xs text-clinical-muted">{item.subtitle}</p> : null}
            {item.statusTag ? (
              <div className="mt-1.5">
                <Tag tone={item.statusTag.tone}>{item.statusTag.label}</Tag>
              </div>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
