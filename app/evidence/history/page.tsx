import { Badge } from "@/components/Badge";
import { EvidenceHistoryClient } from "@/components/EvidenceHistoryClient";
import { ProductPageShell } from "@/components/ProductPageShell";
import Link from "next/link";

export default function EvidenceHistoryPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Evidence History</p>
      <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
        Previously analyzed artifacts, reviews, and action plans.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        When PostgreSQL is running, MedX shows persisted evidence reviews newest first. This makes the demo loop visible:
        artifact input, deterministic analysis, stored recommendation, and action plan.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Badge tone="mint">Evidence History</Badge>
        <Badge tone="blue">PostgreSQL backed</Badge>
        <Badge tone="amber">Research Only</Badge>
        <Badge tone="rose">Not Clinical Validation</Badge>
      </div>
      <Link
        href="/audit"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg border border-med-mint/35 bg-med-mint/10 px-5 text-sm font-black text-med-mint"
      >
        Open Audit Trail
      </Link>
      <EvidenceHistoryClient />
    </ProductPageShell>
  );
}
