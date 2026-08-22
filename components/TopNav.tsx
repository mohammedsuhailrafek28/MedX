import Link from "next/link";

export const navGroups = [
  {
    label: "Operate",
    items: [
      { href: "/demo", label: "Start Safety Journey", primary: true },
      { href: "/federation", label: "Command Center" },
      { href: "/mission-control", label: "Mission Control" },
      { href: "/workspaces", label: "Workspaces" },
      { href: "/models", label: "Models" }
    ]
  },
  {
    label: "Collaborate",
    items: [{ href: "/collaborations", label: "Collaborations" }]
  },
  {
    label: "Trust",
    items: [
      { href: "/sentinel", label: "Sentinel" },
      { href: "/agent-trace", label: "Agent Trace" },
      { href: "/privacy-center", label: "Privacy Center" },
      { href: "/claims", label: "Claims" }
    ]
  },
  {
    label: "Science",
    items: [
      { href: "/research", label: "Research" },
      { href: "/evidence/analyze", label: "Analyze" },
      { href: "/evidence/history", label: "History" }
    ]
  },
  {
    label: "Admin",
    items: [
      { href: "/doctor", label: "Doctor Workspace" },
      { href: "/pharmacist", label: "Pharmacist Workspace" },
      { href: "/settings", label: "Settings" }
    ]
  }
];

export const topNavItems = navGroups.flatMap((group) => group.items);

export function TopNav() {
  return (
    <nav className="sticky top-0 z-40 border-b border-clinical-border/70 bg-clinical-surface/90 backdrop-blur">
      <div className="mx-auto flex min-h-[66px] max-w-[1400px] flex-col gap-3 px-5 py-3 sm:px-10 lg:px-14 xl:flex-row xl:items-center xl:justify-between">
      <Link href="/" className="flex items-center gap-3 text-[15px] font-semibold tracking-[-0.015em] text-clinical-ink">
        <span className="grid h-8 w-8 place-items-center rounded-[10px] border border-clinical-border bg-clinical-frost text-[13px] font-semibold text-clinical-blue">M</span>
        MedX
      </Link>
      <div className="flex w-full min-w-0 flex-wrap gap-x-5 gap-y-2 text-[13px] xl:w-auto">
        {navGroups.map((group) => (
          <div key={group.label} className="min-w-0 flex items-center gap-2">
            <span className="text-[12px] font-medium text-clinical-muted">{group.label}</span>
            <div className="flex flex-wrap gap-1">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    item.primary
                      ? "rounded-[11px] border border-clinical-blue bg-clinical-blue px-3 py-1.5 font-semibold text-white transition hover:bg-[#1557C9]"
                      : "rounded-[10px] border border-transparent px-2.5 py-1.5 font-medium text-clinical-muted transition hover:border-clinical-border hover:bg-clinical-frost hover:text-clinical-ink"
                  }
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      </div>
    </nav>
  );
}
