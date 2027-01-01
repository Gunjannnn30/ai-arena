import { LabShell } from "@/components/layout/LabShell";

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return <LabShell>{children}</LabShell>;
}
