import { DoctorAppFrame } from "@/components/doctor/DoctorAppFrame";

export default function DoctorLayout({ children }: { children: React.ReactNode }) {
  return <DoctorAppFrame>{children}</DoctorAppFrame>;
}
