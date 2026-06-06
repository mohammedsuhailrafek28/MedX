import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Platform settings"
        title="Configuration placeholder for the future MedX platform."
        description="Settings are intentionally non-operational in the MVP. This route frames the future integration and governance controls."
        badge="Placeholder"
      />
      <div className="grid gap-5 lg:grid-cols-3">
        {[
          ["FedMed artifact source", "Configure where exported benchmark summaries and reports will be read from."],
          ["Organization workspace", "Future tenant, hospital, and researcher management."],
          ["Governance controls", "Future audit, review, and claim-approval workflows."]
        ].map(([title, description]) => (
          <Card key={title}>
            <Badge tone="blue">Future module</Badge>
            <h2 className="mt-4 text-xl font-black">{title}</h2>
            <p className="mt-3 leading-7 text-white/70">{description}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
