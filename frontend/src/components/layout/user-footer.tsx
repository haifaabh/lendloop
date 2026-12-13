"use client";

import { api } from "@backend/_generated/api";
import { useClerk } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";

export function UserFooter() {
  const me = useQuery(api.users.me);
  const { signOut } = useClerk();

  return (
    <div className="mt-auto flex flex-col gap-3 border-t border-side-line pt-4 text-sm text-side-muted">
      <div className="truncate">
        {me?.displayName ?? "Signed in"}
        {me?.role === "admin" && " · Admin"}
      </div>
      <Button
        variant="outline"
        className="border-side-muted text-side-text hover:bg-white/10"
        onClick={() => signOut({ redirectUrl: "/" })}
      >
        Sign out
      </Button>
    </div>
  );
}
