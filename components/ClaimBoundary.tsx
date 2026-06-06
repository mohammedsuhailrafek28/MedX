import { Badge } from "@/components/Badge";

export function ClaimBoundary() {
  return (
    <div className="surface-soft border-med-amber/30 p-5">
      <div className="mb-3 flex flex-wrap gap-2">
        <Badge tone="amber">Research only</Badge>
        <Badge tone="rose">Not diagnostic</Badge>
        <Badge tone="blue">Not compliance certified</Badge>
      </div>
      <p className="text-sm leading-6 text-white/80">
        MedX is not production-ready, not HIPAA compliant, not GDPR compliant, not clinically validated,
        and not clinical diagnostic software. FedMed artifacts are research evidence only.
      </p>
    </div>
  );
}
