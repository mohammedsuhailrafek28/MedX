import Link from "next/link";

const FOOTER_LINKS = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Sentinel", href: "#sentinel" },
  { label: "Federation", href: "#federation" },
  { label: "Proof", href: "#proof" },
  { label: "Overview", href: "#overview" },
];

/**
 * Dark footer band closing the landing page, matching the teammate
 * reference landing's dark footer treatment. See LandingHero/LandingStory.
 */
export function LandingFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#050b18] text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:px-10 lg:grid-cols-[1.1fr_0.9fr_auto]">
        <div className="max-w-md">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-[10px] border border-white/15 bg-white/[0.06] text-sm font-semibold text-clinicalDark-teal">
              M
            </span>
            <div>
              <p className="font-clinical text-base font-semibold tracking-[-0.02em] text-white">MedX</p>
              <p className="text-sm text-white/50">Clinical intelligence &middot; federated learning &middot; Sentinel trust</p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-white/55">
            Research prototype for privacy-preserving, cross-hospital medication-safety learning. Not for clinical
            use; production authentication is not implemented.
          </p>
        </div>

        <nav aria-label="Landing sections" className="grid grid-cols-2 gap-3 text-sm text-white/65 sm:max-w-xs">
          {FOOTER_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition hover:text-white">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex flex-col items-start gap-3 lg:items-end">
          <Link
            href="/access"
            className="landing-primary-cta inline-flex min-h-11 items-center rounded-full border border-clinicalDark-blue bg-clinicalDark-blue px-6 py-2.5 text-sm font-semibold text-white shadow-[0_18px_36px_rgba(37,99,235,0.24)] transition hover:bg-[#3b76f0]"
          >
            Enter Environment
          </Link>
          <p className="text-[12px] text-white/40">Seeded research access &middot; not production authentication</p>
        </div>
      </div>
    </footer>
  );
}
