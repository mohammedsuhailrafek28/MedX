import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { ArtifactExplorerClient } from "@/components/ArtifactExplorerClient";
import { PageHeader } from "@/components/PageHeader";
import { medxApi, withApiFallback } from "@/lib/api";
import { loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default async function ArtifactsPage() {
  const evidence = loadFedMedEvidence();
  const artifactResult = await withApiFallback(() => medxApi.artifacts(), evidence.reports);
  const artifacts = artifactResult.data;

  return (
    <>
      <PageHeader
        eyebrow="Research artifact explorer"
        title="Browse the evidence objects that make MedX credible."
        description="Imported FedMed Markdown reports are listed from data/fedmed with availability and excerpts."
        badge="Research artifacts only"
      />
      <div className="mb-5">
        <ApiStatusIndicator status={artifactResult.status} error={artifactResult.error?.message ?? null} />
      </div>
      <ArtifactExplorerClient artifacts={artifacts} />
    </>
  );
}
