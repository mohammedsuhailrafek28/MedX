import Link from "next/link";
import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback } from "@/lib/api";
import { collaborations } from "@/lib/product-platform";

export default async function CollaborationsPage() {
  const collaborationResult = await withApiFallback(() => medxApi.collaborations(), collaborations);
  const displayedCollaborations = collaborationResult.data;

  return (
    <ProductPageShell>
      <p className="eyebrow">Collaborations</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        Institution collaborations, shared projects, and evidence generation.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        MedX describes multi-institution AI work in healthcare language: partner hospitals, shared projects,
        research partnerships, and evidence generation.
      </p>
      <div className="mt-5">
        <ApiStatusIndicator status={collaborationResult.status} error={collaborationResult.error?.message ?? null} />
      </div>
      <Link href="/collaborations/network" className="mt-8 inline-flex rounded-lg bg-med-mint px-5 py-3 text-sm font-black text-night">
        View hospital network
      </Link>
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {displayedCollaborations.map((collaboration) => (
          <MotionCard key={collaboration.name}>
            <Badge tone="blue">{collaboration.partners}</Badge>
            <h2 className="mt-4 text-2xl font-black">{collaboration.name}</h2>
            <p className="mt-3 leading-7 text-white/68">{collaboration.purpose}</p>
            <p className="mt-5 rounded-lg border border-med-mint/20 bg-med-mint/10 p-3 text-sm font-bold text-med-mint">
              {collaboration.evidence}
            </p>
          </MotionCard>
        ))}
      </div>
    </ProductPageShell>
  );
}
