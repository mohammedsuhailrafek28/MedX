import Link from "next/link";
import { ClaimBoundary } from "@/components/ClaimBoundary";
import { MotionSection } from "@/components/MotionSection";
import { TopNav } from "@/components/TopNav";

export function ProductPageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-clinical-canvas text-clinical-ink">
      <TopNav />
      <MotionSection className="mx-auto max-w-[1400px] px-5 pb-16 pt-10 sm:px-10 lg:px-14">{children}</MotionSection>
      <footer className="mx-auto max-w-[1400px] px-5 pb-10 text-sm text-clinical-muted sm:px-10 lg:px-14">
        <ClaimBoundary />
        <Link href="/claims" className="mt-4 inline-flex font-semibold text-clinical-blue">
          Read full claims and boundaries
        </Link>
      </footer>
    </main>
  );
}
