import { AuditTimelineClient } from "@/components/AuditTimelineClient";
import { Badge } from "@/components/Badge";
import { ProductPageShell } from "@/components/ProductPageShell";

export default function AuditPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Audit Trail</p>
      <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
        A persisted history of platform actions.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        MedX records demo-safe workflow events for workspace creation, model registration, artifact upload, evidence
        review, and action-plan generation. This is governance history for the prototype, not regulatory certification.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Badge tone="mint">PostgreSQL backed</Badge>
        <Badge tone="blue">Governance history</Badge>
        <Badge tone="amber">Research prototype</Badge>
        <Badge tone="rose">Not compliance certification</Badge>
      </div>
      <AuditTimelineClient />
    </ProductPageShell>
  );
}
