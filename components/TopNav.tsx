import Link from "next/link";

export const navGroups = [
  {
    label: "Operate",
    items: [
      { href: "/mission-control", label: "Mission Control", primary: true },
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
    items: [{ href: "/settings", label: "Settings" }]
  }
];

export const topNavItems = navGroups.flatMap((group) => group.items);

export function TopNav() {
  return (
    <nav className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-6 sm:px-8 xl:flex-row xl:items-start xl:justify-between">
      <Link href="/" className="flex items-center gap-3 text-lg font-black">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-med-mint text-night">M</span>
        MedX
      </Link>
      <div className="flex w-full min-w-0 flex-wrap gap-x-4 gap-y-4 text-sm sm:gap-x-6 xl:w-auto">
        {navGroups.map((group) => (
          <div key={group.label} className="min-w-0 flex flex-col gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.18em] text-white/35">{group.label}</span>
            <div className="flex flex-wrap gap-2">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    item.primary
                      ? "rounded-full border border-med-mint/35 bg-med-mint/10 px-3 py-1.5 font-black text-med-mint transition hover:border-med-mint/70 hover:bg-med-mint/15"
                      : "rounded-full border border-transparent px-3 py-1.5 font-semibold text-white/60 transition hover:border-white/10 hover:bg-white/5 hover:text-white"
                  }
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
