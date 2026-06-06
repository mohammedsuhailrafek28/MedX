import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";

export default function PlatformSettingsPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Settings</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        Platform settings for future organization controls.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        Settings are placeholders in this MVP. They frame future controls for evidence sources, workspaces, privacy
        preferences, and review workflows.
      </p>
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {[
          ["Evidence sources", "Choose where imported evidence reports will come from."],
          ["Workspace controls", "Manage future hospital teams, model access, and collaboration settings."],
          ["Review workflows", "Prepare governance and review steps before any deployment claim."]
        ].map(([title, description]) => (
          <MotionCard key={title}>
            <Badge tone="blue">Future setting</Badge>
            <h2 className="mt-4 text-2xl font-black">{title}</h2>
            <p className="mt-3 leading-7 text-white/68">{description}</p>
          </MotionCard>
        ))}
      </div>
    </ProductPageShell>
  );
}
