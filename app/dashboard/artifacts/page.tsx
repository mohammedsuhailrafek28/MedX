import { ArtifactExplorerClient } from "@/components/ArtifactExplorerClient";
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
      <ArtifactExplorerClient artifacts={evidence.reports} />
    </>
  );
}
