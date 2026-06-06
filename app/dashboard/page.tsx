import Link from "next/link";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { PageHeader } from "@/components/PageHeader";

const technicalAccess = [
  {
    href: "/mission-control",
    title: "Mission Control",
    description: "Primary operating center for workspaces, models, privacy, evidence, and monitoring.",
    badge: "Primary"
  },
  {
    href: "/dashboard/fedmed",
    title: "FedMed Viewer",
    description: "Research benchmark evidence imported from the FedMed engine.",
    badge: "Research"
  },
  {
    href: "/dashboard/artifacts",
    title: "Artifact Explorer",
    description: "Imported evidence reports, metric analysis, calibration notes, and readiness gaps.",
    badge: "Evidence"
  },
  {
    href: "/dashboard/compliance",
    title: "Compliance Gap Tracker",
    description: "Gap-tracked readiness view; not a compliance certification system.",
    badge: "Gaps"
  },
  {
    href: "/claims",
    title: "Claims and Boundaries",
    description: "Single source of truth for what MedX does and does not claim.",
    badge: "Required"
  },
  {
    href: "/dashboard/settings",
    title: "Settings",
    description: "Product foundation placeholder for future platform configuration.",
    badge: "Placeholder"
  }
];

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="Technical access hub."
        description="Mission Control is the main MedX operating center. This dashboard stays focused on research artifacts, gap tracking, and platform placeholders."
        badge="Mission Control is primary"
      />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {technicalAccess.map((item) => (
          <MotionCard key={item.href}>
            <Badge tone={item.badge === "Primary" ? "mint" : item.badge === "Required" ? "amber" : "blue"}>
              {item.badge}
            </Badge>
            <h2 className="mt-4 text-2xl font-black text-white">{item.title}</h2>
            <p className="mt-3 min-h-20 text-sm leading-6 text-white/68">{item.description}</p>
            <Link
              href={item.href}
              className="mt-5 inline-flex rounded-lg border border-white/15 px-4 py-2 text-sm font-black text-white transition hover:border-med-mint/50 hover:text-med-mint"
            >
              Open
            </Link>
          </MotionCard>
        ))}
      </div>
    </>
  );
}
