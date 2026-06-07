import Link from "next/link";
import { ClaimBoundary } from "@/components/ClaimBoundary";
import { MotionSection } from "@/components/MotionSection";
import { navGroups } from "@/components/TopNav";

const dashboardNavGroups = [
  ...navGroups,
  {
    label: "Evidence",
    items: [
      { href: "/dashboard/fedmed", label: "FedMed Viewer" },
      { href: "/dashboard/artifacts", label: "Research Artifacts" }
    ]
  }
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="border-b border-borderSoft bg-panel/92 p-5 sm:p-6 lg:border-b-0 lg:border-r">
        <Link href="/" className="flex items-center gap-3 text-lg font-black">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-med-mint text-night">M</span>
          MedX
        </Link>
        <nav className="mt-6 grid gap-4 sm:grid-cols-2 lg:mt-8 lg:grid-cols-1">
          {dashboardNavGroups.map((group) => (
            <div key={group.label} className="grid gap-2">
              <p className="px-3 text-[10px] font-black uppercase tracking-[0.18em] text-white/35">{group.label}</p>
              <div className="grid gap-1">
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={
                      "rounded-lg px-3 py-2 text-sm font-semibold transition hover:bg-white/10 hover:text-white " +
                      ("primary" in item && item.primary ? "bg-med-mint/10 text-med-mint" : "text-white/60")
                    }
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-8 hidden lg:block">
          <ClaimBoundary />
        </div>
      </aside>
      <main className="px-5 py-8 sm:px-8 lg:px-10">
        <MotionSection>{children}</MotionSection>
      </main>
    </div>
  );
}
