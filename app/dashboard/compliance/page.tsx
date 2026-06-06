import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { complianceGaps } from "@/lib/data";

const toneByStatus = {
  "Research only": "blue",
  Partial: "amber",
  Blocked: "rose"
} as const;

export default function CompliancePage() {
  return (
    <>
      <PageHeader
        eyebrow="Compliance gap tracker"
        title="Track what is missing before any regulated claim."
        description="The MVP makes HIPAA, GDPR, clinical validation, audit, and security gaps visible. It does not close them."
        badge="No compliance claim"
      />
      <div className="grid gap-5 lg:grid-cols-2">
        {complianceGaps.map((gap) => (
          <Card key={gap.key}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-black">{gap.title}</h2>
              <Badge tone={toneByStatus[gap.status]}>{gap.status}</Badge>
            </div>
            <p className="mt-4 leading-7 text-white/70">{gap.detail}</p>
            <div className="mt-5 rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-bold uppercase text-white/44">Next step</p>
              <p className="mt-2 text-sm leading-6 text-white/70">{gap.nextStep}</p>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
