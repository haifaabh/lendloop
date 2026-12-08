"use client";

import { useConvexAuth } from "convex/react";

// Setup check: confirms Convex accepts the Clerk token. Safe to delete.
export function ConvexAuthStatus() {
  const { isLoading, isAuthenticated } = useConvexAuth();

  if (isLoading) return <p>Convex: checking auth…</p>;
  return <p>Convex: {isAuthenticated ? "authenticated" : "not authenticated"}</p>;
}
