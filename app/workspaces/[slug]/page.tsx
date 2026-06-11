import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { WorkspaceMonitor } from "@/components/WorkspaceMonitor";
import { getWorkspace, workspaces } from "@/lib/product-platform";

export function generateStaticParams() {
  return workspaces.map((workspace) => ({ slug: workspace.slug }));
}

export default async function WorkspaceDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workspace = getWorkspace(slug);

  if (!workspace) {
    notFound();
  }

  return (
    <ProductPageShell>
      <Link href="/workspaces" className="text-sm font-bold text-med-mint">
        Back to workspaces
      </Link>
      <section className="mt-8 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-end">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={workspace.status === "Healthy" ? "mint" : workspace.status === "Experimental" ? "amber" : "blue"}>
              {workspace.status}
            </Badge>
            <Badge>{workspace.privacyStatus}</Badge>
          </div>
          <h1 className="mt-5 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            {workspace.name}
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">{workspace.description}</p>
        </div>
        <MotionCard>
          <p className="eyebrow">Workspace overview</p>
          <div className="mt-5 grid grid-cols-2 gap-4 text-sm text-white/70">
            <Stat label="Members" value={workspace.members.length} />
            <Stat label="Models" value={workspace.models.length} />
            <Stat label="Collaborations" value={workspace.collaborations.length} />
            <Stat label="Evidence Reports" value={workspace.evidenceReports} />
          </div>
        </MotionCard>
      </section>

      <Section title="Members" subtitle="Institutions participating in this workspace.">
        {workspace.members.map((member) => (
          <div key={member.name} className="flex items-center justify-between gap-4 border-b border-white/10 p-5 last:border-b-0">
            <h3 className="text-xl font-black text-white">{member.name}</h3>
            <Badge tone="blue">{member.role}</Badge>
          </div>
        ))}
      </Section>

      <Section title="Models" subtitle="Model cards described in product language: quality, privacy, evidence, and readiness.">
        {workspace.models.map((model) => (
          <MotionCard key={model.name}>
            <Badge tone={model.evidence === "Available" ? "mint" : "amber"}>{model.researchStatus}</Badge>
            <h3 className="mt-4 text-2xl font-black">{model.name}</h3>
            <dl className="mt-5 grid gap-3 text-sm text-white/70">
              <Row label="Evidence" value={model.evidence} />
              <Row label="Explainability" value={model.explainability} />
              <Row label="Privacy Strength" value={model.privacyStrength} />
              <Row label="Model Quality" value={model.quality} />
            </dl>
          </MotionCard>
        ))}
      </Section>

      <Section title="Collaborations" subtitle="Partnerships, shared projects, and contribution activity.">
        {workspace.collaborations.map((collaboration) => (
          <MotionCard key={collaboration.title}>
            <Badge tone="mint">{collaboration.activity}</Badge>
            <h3 className="mt-4 text-2xl font-black">{collaboration.title}</h3>
            <p className="mt-3 leading-7 text-white/68">{collaboration.description}</p>
          </MotionCard>
        ))}
      </Section>

      <section className="mt-14 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        <div className="grid divide-y divide-white/10 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        <div className="p-6">
          <Badge tone="mint">Evidence</Badge>
          <h2 className="mt-4 text-3xl font-black">{workspace.evidenceReports} evidence reports</h2>
          <p className="mt-3 leading-7 text-white/68">Evidence generated and preserved for review.</p>
        </div>
        <div className="p-6">
          <Badge tone="blue">Privacy</Badge>
          <h2 className="mt-4 text-3xl font-black">High privacy strength</h2>
          <p className="mt-3 leading-7 text-white/68">Patient data remains inside participating institutions.</p>
        </div>
        <div className="p-6">
          <Badge tone="amber">Readiness</Badge>
          <h2 className="mt-4 text-3xl font-black">{workspace.readiness}</h2>
          <p className="mt-3 leading-7 text-white/68">Research foundation only; not clinical deployment.</p>
        </div>
        </div>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Timeline</p>
        <div className="mt-6 grid gap-4">
          {workspace.timeline.map((event, index) => (
            <div key={event} className="surface-soft flex items-center gap-4 p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                {index + 1}
              </span>
              <p className="font-bold text-white">{event}</p>
            </div>
          ))}
        </div>
      </section>

      <WorkspaceMonitor workspace={workspace} />
    </ProductPageShell>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <p className="eyebrow">{title}</p>
      <p className="mt-3 max-w-3xl text-lg leading-8 text-white/68">{subtitle}</p>
      <div className="mt-6 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035] lg:grid lg:grid-cols-3">{children}</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-4">
      <p className="text-white/50">{label}</p>
      <p className="mt-2 text-3xl font-black text-white">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/5 p-3">
      <dt className="text-white/50">{label}</dt>
      <dd className="text-right font-bold text-white">{value}</dd>
    </div>
  );
}
