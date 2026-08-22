"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tag } from "@/components/clinical/Tag";
import { usePharmacySession } from "@/components/pharmacy/PharmacyProvider";

const nav = [
  { href: "/pharmacist", label: "Overview" },
  { href: "/pharmacist/queue", label: "Queue" },
];

/**
 * MedX Clinical Intelligence application shell for /pharmacist routes,
 * mirroring DoctorShell's top-nav application-shell structure with a teal
 * accent so the pharmacy surface reads as the same product with a different
 * professional lens (see CLAUDE.md section 4).
 */
export function PharmacyShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const session = usePharmacySession();

  const connectionTone = session.error ? "critical" : session.loading ? "blue" : "verified";

  const activeHref = nav
    .filter((item) => pathname === item.href || (pathname?.startsWith(`${item.href}/`) ?? false))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="flex h-screen min-h-0 flex-col bg-clinical-canvas font-clinical text-clinical-ink">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-clinical-border bg-clinical-surface px-4 py-2 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid size-7 place-items-center rounded border border-clinical-teal/40 bg-clinical-teal/10 text-xs font-semibold text-clinical-teal">
            M
          </span>
          <span className="hidden text-sm font-semibold tracking-tight text-clinical-ink sm:inline">MedX</span>
        </Link>

        <div className="hidden items-center gap-1.5 md:flex">
          <Tag tone="muted">{session.pharmacist?.hospital.code ?? "Hospital pending"}</Tag>
        </div>

        <nav aria-label="Pharmacy modules" className="flex items-center gap-1">
          {nav.map((item) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-[9px] px-3 py-1.5 text-sm font-medium transition ${
                  active ? "bg-clinical-teal/10 text-clinical-teal" : "text-clinical-muted hover:bg-clinical-frost hover:text-clinical-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-3">
          <div className="hidden min-w-0 text-right sm:block">
            <p className="truncate text-sm font-semibold leading-tight text-clinical-ink">
              {session.pharmacist?.name ?? "Resolving prototype pharmacist"}
            </p>
            <p className="truncate text-[11px] leading-tight text-clinical-muted">Pharmacist</p>
          </div>
          <Tag tone={connectionTone}>{session.connectionLabel}</Tag>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        {session.error ? (
          <div className="border-b border-clinical-critical/25 bg-clinical-critical/10 px-4 py-2.5 text-sm text-clinical-critical sm:px-6">
            {session.error}
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}
