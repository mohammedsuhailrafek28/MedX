import { Badge } from "@/components/Badge";
import { LiveWorkspacesClient } from "@/components/LiveWorkspacesClient";
import { ProductPageShell } from "@/components/ProductPageShell";
import { hospitalAdminFlow, workspaces } from "@/lib/product-platform";

export default function WorkspacesPage() {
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
      <section className="mt-10 rounded-[2rem] border border-med-mint/25 bg-med-mint/10 p-6 md:p-8">
        <Badge tone="mint">Hospital admin flow</Badge>
        <h2 className="mt-4 text-3xl font-black text-white">Start with a workspace. End with reviewable reports.</h2>
        <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-night/35">
          <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-6">
          {hospitalAdminFlow.map((step, index) => (
            <div key={step} className="p-4">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">Step {index + 1}</p>
              <p className="mt-2 text-sm font-black leading-6 text-white">{step}</p>
            </div>
          ))}
          </div>
        </div>
      </section>
      <LiveWorkspacesClient fallbackWorkspaces={workspaces} />
    </ProductPageShell>
  );
}
