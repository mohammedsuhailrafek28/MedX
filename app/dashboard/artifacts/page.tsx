import { ArtifactExplorerClient } from "@/components/ArtifactExplorerClient";
import { Badge } from "@/components/Badge";
import { PageHeader } from "@/components/PageHeader";
import { loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default function ArtifactsPage() {
  const evidence = loadFedMedEvidence();

  return (
    <>
      <PageHeader
        eyebrow="Research artifact explorer"
        title="Browse the evidence objects that make MedX credible."
        description="Imported FedMed Markdown reports are listed from data/fedmed with availability and excerpts."
        badge="Research artifacts only"
      />
      <div className="surface-soft mb-6 border-med-amber/30 p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone="amber">Research artifacts only</Badge>
          <Badge tone="rose">Not clinical validation</Badge>
          <Badge tone="rose">Not diagnostic software</Badge>
          <Badge tone="blue">Not compliance certification</Badge>
        </div>
      </div>
      <ArtifactExplorerClient artifacts={evidence.reports} />
    </>
  );
}
