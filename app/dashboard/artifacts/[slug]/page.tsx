import Link from "next/link";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { MarkdownArtifact } from "@/components/MarkdownArtifact";
import { listArtifactDefinitions, loadArtifactBySlug } from "@/lib/fedmed-artifacts";

export function generateStaticParams() {
  return listArtifactDefinitions().map((artifact) => ({
    slug: artifact.slug
  }));
}

export default async function ArtifactDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const artifact = loadArtifactBySlug(slug);

  return (
    <div>
      <Link href="/dashboard/artifacts" className="text-sm font-bold text-med-mint">
        Back to artifacts
      </Link>

      <div className="mt-6 surface-soft border-med-amber/30 p-5">
        <Badge tone="amber">Research artifact only</Badge>
        <p className="mt-3 text-sm leading-6 text-white/75">
          Not clinical validation. Not diagnostic software. Not compliance certification.
        </p>
      </div>

      <header className="my-8">
        <div className="mb-4 flex flex-wrap gap-3">
          <Badge tone={artifact.available ? "mint" : "rose"}>{artifact.available ? "Imported" : "Missing"}</Badge>
          <Badge>{artifact.artifactType}</Badge>
        </div>
        <h1 className="max-w-5xl text-4xl font-black leading-tight tracking-normal text-white md:text-6xl">
          {artifact.title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-white/68">{artifact.claimStatus}</p>
      </header>

      <div className="mb-6 grid gap-5 lg:grid-cols-4">
        <MetaCard label="Source repo" value="FedMed" />
        <MetaCard label="Artifact type" value={artifact.artifactType} />
        <MetaCard label="Last imported" value={artifact.lastImported ? new Date(artifact.lastImported).toLocaleString() : "Unavailable"} />
        <MetaCard label="Claim status" value={artifact.available ? "Research only" : "Unavailable"} />
      </div>

      <Card className="overflow-hidden">
        <MarkdownArtifact content={artifact.content} />
      </Card>
    </div>
  );
}

function MetaCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-xs font-bold uppercase text-white/45">{label}</p>
      <p className="mt-3 text-sm font-semibold leading-6 text-white/78">{value}</p>
    </Card>
  );
}
