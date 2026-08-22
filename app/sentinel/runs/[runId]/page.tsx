import { SentinelRunInspector } from "@/components/federation/CommandCenter";

export default async function SentinelRunPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;
  return <SentinelRunInspector runId={Number(runId)} />;
}
