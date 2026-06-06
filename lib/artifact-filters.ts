import type { ImportedReport } from "@/lib/fedmed-artifacts";

export type ArtifactFilters = {
  query?: string;
  artifactType?: string;
  claimStatus?: string;
  availability?: "all" | "available" | "missing";
};

export function filterArtifacts(artifacts: ImportedReport[], filters: ArtifactFilters): ImportedReport[] {
  const query = filters.query?.trim().toLowerCase() ?? "";

  return artifacts.filter((artifact) => {
    const matchesQuery =
      !query ||
      [artifact.title, artifact.filename, artifact.artifactType, artifact.excerpt, artifact.content]
        .join(" ")
        .toLowerCase()
        .includes(query);
    const matchesType = !filters.artifactType || filters.artifactType === "all" || artifact.artifactType === filters.artifactType;
    const matchesClaim =
      !filters.claimStatus || filters.claimStatus === "all" || artifact.claimStatus.toLowerCase().includes(filters.claimStatus.toLowerCase());
    const matchesAvailability =
      !filters.availability ||
      filters.availability === "all" ||
      (filters.availability === "available" && artifact.available) ||
      (filters.availability === "missing" && !artifact.available);

    return matchesQuery && matchesType && matchesClaim && matchesAvailability;
  });
}
