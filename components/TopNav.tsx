import Link from "next/link";

export const topNavItems = [
  { href: "/", label: "Home" },
  { href: "/mission-control", label: "Mission Control" },
  { href: "/workspaces", label: "Workspaces" },
  { href: "/models", label: "Models" },
  { href: "/collaborations", label: "Collaborations" },
  { href: "/privacy-center", label: "Privacy Center" },
  { href: "/research", label: "Research" },
  { href: "/claims", label: "Claims" },
  { href: "/settings", label: "Settings" }
];

export function TopNav() {
  return (
    <nav className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
      <Link href="/" className="flex items-center gap-3 text-lg font-black">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-med-mint text-night">M</span>
        MedX
      </Link>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-white/60">
        {topNavItems.map((item) => (
          <Link key={item.href} href={item.href} className="transition hover:text-white">
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
