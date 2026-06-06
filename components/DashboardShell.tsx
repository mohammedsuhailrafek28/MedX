import Link from "next/link";
import { ClaimBoundary } from "@/components/ClaimBoundary";
import { MotionSection } from "@/components/MotionSection";

const navItems = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/fedmed", label: "FedMed Results" },
  { href: "/dashboard/compliance", label: "Compliance" },
  { href: "/dashboard/artifacts", label: "Artifacts" },
  { href: "/dashboard/settings", label: "Settings" }
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="border-b border-borderSoft bg-panel/92 p-5 sm:p-6 lg:border-b-0 lg:border-r">
        <Link href="/" className="flex items-center gap-3 text-lg font-black">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-med-mint text-night">M</span>
          MedX
        </Link>
        <nav className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:mt-8 lg:grid-cols-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-8">
          <ClaimBoundary />
        </div>
      </aside>
      <main className="px-5 py-8 sm:px-8 lg:px-10">
        <MotionSection>{children}</MotionSection>
      </main>
    </div>
  );
}
