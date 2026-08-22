"use client";

import { DoctorProvider } from "@/components/doctor/DoctorProvider";
import { DoctorShell } from "@/components/doctor/DoctorShell";

export function DoctorAppFrame({ children }: { children: React.ReactNode }) {
  return (
    <DoctorProvider>
      <DoctorShell>{children}</DoctorShell>
    </DoctorProvider>
  );
}
