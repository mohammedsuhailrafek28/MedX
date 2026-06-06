import Link from "next/link";
import { ClaimBoundary } from "@/components/ClaimBoundary";
import { MotionSection } from "@/components/MotionSection";
import { TopNav } from "@/components/TopNav";

export function ProductPageShell({ children }: { children: React.ReactNode }) {
  return (
    <main>
      <TopNav />
      <MotionSection className="mx-auto max-w-7xl px-5 pb-16 pt-8 sm:px-8">{children}</MotionSection>
      <footer className="mx-auto max-w-7xl px-5 pb-10 text-sm text-white/50 sm:px-8">
        <ClaimBoundary />
        <Link href="/claims" className="mt-4 inline-flex font-bold text-med-mint">
          Read full claims and boundaries
        </Link>
      </footer>
    </main>
  );
}
