import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { RoleGate } from "@/components/layout/role-gate";

export default function MemberLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate allow="user">
      <AppShell variant="member">{children}</AppShell>
    </RoleGate>
  );
}
