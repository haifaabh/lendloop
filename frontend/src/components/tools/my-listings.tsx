"use client";

import { api } from "@backend/_generated/api";
import { useQuery } from "convex/react";
import { ListingRow } from "./listing-row";

export function MyListings() {
  const tools = useQuery(api.tools.listMine);

  if (tools === undefined) {
    return (
      <div className="mt-6 flex flex-col gap-3" aria-busy="true" aria-label="Loading your listings">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[82px] animate-pulse rounded-xl bg-chip" />
        ))}
      </div>
    );
  }

  if (tools.length === 0) {
    return (
      <p className="mt-6 rounded-xl border border-line bg-card p-6 text-muted">
        You haven&apos;t listed anything yet. Lend a tool and your neighbours can ask to borrow it.
      </p>
    );
  }

  return (
    <ul className="mt-6 flex flex-col gap-3">
      {tools.map((tool) => (
        <ListingRow key={tool._id} tool={tool} />
      ))}
    </ul>
  );
}
