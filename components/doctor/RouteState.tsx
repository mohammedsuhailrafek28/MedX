"use client";

import Link from "next/link";
import { Card } from "@/components/Card";

export function LoadingState({ title, message }: { title: string; message: string }) {
  return (
    <Card>
      <div className="text-sm font-semibold text-clinical-teal">Loading</div>
      <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-clinical-ink">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-clinical-muted">{message}</p>
    </Card>
  );
}

export function EmptyState({
  title,
  message,
  actionHref,
  actionLabel,
}: {
  title: string;
  message: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <Card>
      <div className="text-sm font-semibold text-clinical-muted">Empty</div>
      <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-clinical-ink">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-clinical-muted">{message}</p>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="clinical-button-secondary mt-5"
        >
          {actionLabel}
        </Link>
      ) : null}
    </Card>
  );
}

export function ErrorState({
  title,
  message,
  actionLabel,
  onRetry,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="border-clinical-critical/30">
      <div className="text-sm font-semibold text-clinical-critical">Attention</div>
      <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-clinical-ink">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-clinical-muted">{message}</p>
      {onRetry && actionLabel ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-[12px] border border-clinical-critical/35 bg-clinical-critical/10 px-4 py-2 text-sm font-semibold text-clinical-critical transition hover:border-clinical-critical/70 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {actionLabel}
        </button>
      ) : null}
    </Card>
  );
}
