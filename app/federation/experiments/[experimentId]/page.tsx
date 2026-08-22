import { ExperimentDetailView } from "@/components/federation/CommandCenter";

export default async function FederationExperimentPage({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = await params;
  return <ExperimentDetailView experimentId={Number(experimentId)} />;
}
