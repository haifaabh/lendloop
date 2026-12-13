"use client";

import { api } from "@backend/_generated/api";
import { useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

// Sends people to the right side of the app. Members and admins never share
// pages. This is for convenience only: Convex enforces the real rules.
export function RoleGate({
  allow,
  children,
}: {
  allow: "user" | "admin";
  children: ReactNode;
}) {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");

  useEffect(() => {
    if (isLoaded && !isSignedIn) router.replace("/sign-in");
    else if (me && me.role !== allow) {
      router.replace(me.role === "admin" ? "/admin" : "/tools");
    }
  }, [isLoaded, isSignedIn, me, allow, router]);

  if (!me || me.role !== allow) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center text-muted"
        role="status"
      >
        Loading…
      </div>
    );
  }

  return <>{children}</>;
}
