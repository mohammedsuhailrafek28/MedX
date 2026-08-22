import { PharmacyAppFrame } from "@/components/pharmacy/PharmacyAppFrame";

export default function PharmacistLayout({ children }: { children: React.ReactNode }) {
  return <PharmacyAppFrame>{children}</PharmacyAppFrame>;
}
