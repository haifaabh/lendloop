import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { RoleGate } from "@/components/layout/role-gate";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate allow="admin">
      <AppShell variant="admin">{children}</AppShell>
    </RoleGate>
  );
}
