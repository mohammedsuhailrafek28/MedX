"use client";

import { PharmacyProvider } from "@/components/pharmacy/PharmacyProvider";
import { PharmacyShell } from "@/components/pharmacy/PharmacyShell";

export function PharmacyAppFrame({ children }: { children: React.ReactNode }) {
  return (
    <PharmacyProvider>
      <PharmacyShell>{children}</PharmacyShell>
    </PharmacyProvider>
  );
}
