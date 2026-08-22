"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Tag } from "@/components/clinical/Tag";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { usePharmacySession } from "@/components/pharmacy/PharmacyProvider";
import {
  clinicalTagTone,
  matchesPharmacyQueueFilter,
  pharmacyReviewTone,
  severityTone,
  type PharmacyQueueFilter,
} from "@/lib/clinical-ui";

const FILTERS: Array<{ key: PharmacyQueueFilter; label: string; categoryKey: string | null }> = [
  { key: "ALL", label: "All", categoryKey: null },
  { key: "PENDING_REVIEW", label: "Pending review", categoryKey: "new_reviews" },
  { key: "HIGH_RISK", label: "High risk", categoryKey: "high_risk" },
  { key: "READY_TO_DISPENSE", label: "Ready to dispense", categoryKey: "ready_to_dispense" },
  { key: "HELD", label: "Held", categoryKey: "held" },
];

export default function PharmacistQueuePage() {
  return (
    <Suspense
      fallback={<LoadingState title="Loading pharmacist queue" message="Fetching prescriptions awaiting pharmacy review." />}
    >
      <PharmacistQueueWorkspace />
    </Suspense>
  );
}

function PharmacistQueueWorkspace() {
  const session = usePharmacySession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const requestedFilter = searchParams?.get("filter") as PharmacyQueueFilter | null;
  const initialFilter = FILTERS.some((entry) => entry.key === requestedFilter) ? (requestedFilter as PharmacyQueueFilter) : "ALL";
  const [filter, setFilter] = useState<PharmacyQueueFilter>(initialFilter);

  function applyFilter(next: PharmacyQueueFilter) {
    setFilter(next);
    const params = new URLSearchParams(searchParams?.toString());
    if (next === "ALL") {
      params.delete("filter");
    } else {
      params.set("filter", next);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : (pathname ?? "/pharmacist/queue"), { scroll: false });
  }

  if (session.loading && !session.queue) {
    return <LoadingState title="Loading pharmacist queue" message="Fetching prescriptions awaiting pharmacy review." />;
  }
  if (session.error && !session.queue) {
    return <ErrorState title="Pharmacist queue unavailable" message={session.error} actionLabel="Retry" onRetry={() => void session.refreshQueue()} />;
  }
  if (!session.queue) {
    return <ErrorState title="Pharmacist queue unavailable" message="No queue payload was returned from the clinical API." />;
  }

  const queue = session.queue;
  const visibleQueue = queue.queue.filter((item) => matchesPharmacyQueueFilter(item, filter));

  return (
    <div className="px-5 py-5 sm:px-8 sm:py-6">
    <div className="clinical-surface p-5">
      <p className="text-xs font-semibold text-clinical-teal">Pharmacy queue</p>
      <h1 className="mt-1 text-xl font-semibold leading-tight tracking-[-0.02em] text-clinical-ink">Prescriptions requiring pharmacist review</h1>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter the pharmacy queue">
        {FILTERS.map((entry) => {
          const active = filter === entry.key;
          const count = entry.categoryKey ? queue.categories[entry.categoryKey] ?? 0 : queue.queue.length;
          return (
            <button
              key={entry.key}
              type="button"
              aria-pressed={active}
              onClick={() => applyFilter(entry.key)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue ${
                active
                  ? "border-clinical-teal bg-clinical-teal/10 text-clinical-teal"
                  : "border-clinical-border bg-clinical-frost text-clinical-muted hover:border-clinical-teal/40 hover:text-clinical-ink"
              }`}
            >
              {entry.label}
              <span className="tabular-data ml-1.5 text-xs opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-3">
        {visibleQueue.length === 0 ? (
          <div className="rounded-[14px] border border-clinical-border bg-clinical-frost px-4 py-8 text-center">
            <p className="text-sm text-clinical-muted">No prescriptions match this filter right now.</p>
            {filter !== "ALL" ? (
              <button
                type="button"
                onClick={() => applyFilter("ALL")}
                className="mt-3 text-sm font-semibold text-clinical-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue"
              >
                Clear filter
              </button>
            ) : null}
          </div>
        ) : (
          visibleQueue.map((item) => (
            <Link
              key={item.review_id}
              href={`/pharmacist/reviews/${item.review_id}`}
              className="block rounded-[14px] border border-clinical-border bg-clinical-frost px-4 py-4 transition duration-200 hover:border-clinical-teal/40 hover:bg-clinical-surface active:scale-[0.99]"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="font-semibold text-clinical-ink">{item.patient_name}</p>
                  <p className="mt-1 text-sm text-clinical-muted">
                    Prescription #{item.prescription_id} &middot; Doctor: {item.doctor_name}
                  </p>
                  <p className="mt-1 text-sm text-clinical-muted">{item.medications.join(", ")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Tag tone={clinicalTagTone(pharmacyReviewTone(item.review_status))}>{item.review_status}</Tag>
                  <Tag tone={item.priority === "CRITICAL" ? "critical" : item.priority === "HIGH" ? "warning" : "muted"}>
                    {item.priority}
                  </Tag>
                  {item.highest_alert_severity ? (
                    <Tag tone={clinicalTagTone(severityTone(item.highest_alert_severity))}>{item.highest_alert_severity}</Tag>
                  ) : null}
                  {item.override_status !== "NONE" ? <Tag tone="warning">Doctor override</Tag> : null}
                  {item.fallback_used ? <Tag tone="blue">Fallback used</Tag> : null}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
    </div>
  );
}
