"use client";

import { api } from "@backend/_generated/api";
import { useQuery } from "convex/react";
import { ToolCard } from "./tool-card";

export function PublicTools() {
  const tools = useQuery(api.tools.listPublic);

  if (tools === undefined) {
    return (
      <div
        className="grid grid-cols-2 gap-3.5 sm:grid-cols-3"
        aria-busy="true"
        aria-label="Loading tools"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl bg-chip" />
        ))}
      </div>
    );
  }

  if (tools.length === 0) {
    return (
      <p className="rounded-xl border border-line bg-card p-6 text-muted">
        Nothing on the shelf yet. Be the first to list a tool.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
      {tools.map((tool) => (
        <ToolCard key={tool._id} {...tool} />
      ))}
    </div>
  );
}
