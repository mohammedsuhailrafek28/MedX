"use client";

import Link from "next/link";
import { ActivityPanel } from "@/components/clinical/ActivityPanel";
import { Tag } from "@/components/clinical/Tag";
import { ErrorState, LoadingState } from "@/components/doctor/RouteState";
import { usePharmacySession } from "@/components/pharmacy/PharmacyProvider";
import { clinicalTagTone, pharmacyReviewTone } from "@/lib/clinical-ui";

export default function PharmacistOverviewPage() {
  const session = usePharmacySession();

  if (session.loading && !session.queue) {
    return <LoadingState title="Opening pharmacist workspace" message="Resolving the prototype pharmacist and loading the queue." />;
  }
  if (session.error && !session.queue) {
    return <ErrorState title="Pharmacist workspace unavailable" message={session.error} actionLabel="Retry bootstrap" onRetry={() => void session.refreshQueue()} />;
  }
  if (!session.queue) {
    return <ErrorState title="Queue unavailable" message="The pharmacist queue could not be loaded from the clinical API." />;
  }

  return (
    <div className="space-y-5 px-5 py-5 sm:px-8 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-clinical-teal">Pharmacist overview</p>
          <h1 className="mt-1 text-xl font-semibold leading-tight tracking-[-0.02em] text-clinical-ink">Queue-based medication verification</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tag tone="warning">Synthetic data</Tag>
          <Tag tone="critical">Not for clinical use</Tag>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Pending reviews" value={String(session.queue.categories.new_reviews ?? 0)} href="/pharmacist/queue?filter=PENDING_REVIEW" />
        <StatTile label="High-risk items" value={String(session.queue.categories.high_risk ?? 0)} href="/pharmacist/queue?filter=HIGH_RISK" />
        <StatTile label="Ready to dispense" value={String(session.queue.categories.ready_to_dispense ?? 0)} href="/pharmacist/queue?filter=READY_TO_DISPENSE" />
        <StatTile label="Held" value={String(session.queue.categories.held ?? 0)} href="/pharmacist/queue?filter=HELD" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="clinical-surface p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-clinical-ink">Prescriptions needing attention</h2>
            <Link href="/pharmacist/queue" className="text-xs font-semibold text-clinical-blue hover:underline">
              Open queue
            </Link>
          </div>
          <div className="mt-3">
            <ActivityPanel
              items={session.queue.queue.slice(0, 6).map((item) => ({
                id: item.review_id,
                title: item.patient_name,
                subtitle: `Prescription #${item.prescription_id} · ${item.medications.join(", ")}`,
                statusTag: { tone: clinicalTagTone(pharmacyReviewTone(item.review_status)), label: item.review_status },
                href: `/pharmacist/reviews/${item.review_id}`,
              }))}
              maxVisible={6}
              emptyLabel="No prescriptions are waiting on pharmacy review."
            />
          </div>
        </div>

        <div className="clinical-surface p-5">
          <p className="text-sm font-semibold text-clinical-ink">Prototype labels</p>
          <div className="mt-3 space-y-2.5 text-xs leading-5 text-clinical-muted">
            <p>Pharmacists are a second human safety checkpoint in this prototype.</p>
            <p>Agent traces are read-only; simulated federated evidence never represents a real cross-hospital model update.</p>
            <p>Near misses and interventions become local learning evidence only.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value, href }: { label: string; value: string; href?: string }) {
  const content = (
    <>
      <p className="text-xs font-semibold text-clinical-muted">{label}</p>
      <p className="mt-1.5 text-lg font-semibold text-clinical-ink">{value}</p>
    </>
  );

  if (!href) {
    return <div className="rounded-[14px] border border-clinical-border bg-clinical-frost px-4 py-3">{content}</div>;
  }

  return (
    <Link
      href={href}
      className="block rounded-[14px] border border-clinical-border bg-clinical-frost px-4 py-3 text-left transition duration-200 hover:border-clinical-teal/40 hover:bg-clinical-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-teal active:scale-[0.98]"
    >
      {content}
    </Link>
  );
}
