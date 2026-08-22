import { SecureWorkspaceAccess } from "@/components/access/SecureWorkspaceAccess";

export const metadata = {
  title: "MedX | Secure Workspace Access",
  description: "Seeded research identity access into isolated MedX hospital workspaces.",
};

export default function AccessPage() {
  return <SecureWorkspaceAccess />;
}
