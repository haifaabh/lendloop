"use client";

import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

// Temporary check for step 1
export function AccountStatus() {
  const user = useQuery(api.users.me);

  if (!user) return null;
  return (
    <p>
      {user.name ?? "Signed in"} · role: {user.role}
    </p>
  );
}
