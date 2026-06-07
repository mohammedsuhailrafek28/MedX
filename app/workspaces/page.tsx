import Link from "next/link";
import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback } from "@/lib/api";
import { hospitalAdminFlow, workspaces } from "@/lib/product-platform";

export default async function WorkspacesPage() {
  const workspaceResult = await withApiFallback(() => medxApi.workspaces(), workspaces);
  const displayedWorkspaces = workspaceResult.data;

  return (
    <ProductPageShell>
      <p className="eyebrow">Workspaces</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        Organization-style spaces for hospitals and research teams.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        Think shared hospital organizations: members, AI models, evidence reports, privacy settings, and a timeline of
        shared work.
      </p>
      <div className="mt-5">
        <ApiStatusIndicator status={workspaceResult.status} error={workspaceResult.error?.message ?? null} />
      </div>
      <section className="mt-10 rounded-[2rem] border border-med-mint/25 bg-med-mint/10 p-6 md:p-8">
        <Badge tone="mint">Hospital admin flow</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">Start with a workspace. End with reviewable reports.</h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          {hospitalAdminFlow.map((step, index) => (
            <div key={step} className="rounded-2xl border border-white/10 bg-night/35 p-4">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">Step {index + 1}</p>
              <p className="mt-2 text-sm font-black leading-6 text-white">{step}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {displayedWorkspaces.map((workspace) => (
          <MotionCard key={workspace.name}>
            <div className="flex flex-wrap gap-2">
              <Badge tone={workspace.status === "Healthy" ? "mint" : workspace.status === "Experimental" ? "amber" : "blue"}>
                {workspace.status}
              </Badge>
              <Badge>{workspace.privacyStatus}</Badge>
            </div>
            <h2 className="mt-4 text-2xl font-black">{workspace.name}</h2>
            <p className="mt-3 leading-7 text-white/68">{workspace.description}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm text-white/65">
              <span>Members: {workspace.members.length}</span>
              <span>Models: {workspace.models.length}</span>
              <span>Collaborations: {workspace.collaborations.length}</span>
              <span>Evidence Reports: {workspace.evidenceReports}</span>
              <span>Timeline: Active</span>
              <span>Readiness: {workspace.readiness}</span>
            </div>
            <Link
              href={`/workspaces/${workspace.slug}`}
              className="mt-6 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night"
            >
              Open workspace
            </Link>
          </MotionCard>
        ))}
      </div>
    </ProductPageShell>
  );
}
