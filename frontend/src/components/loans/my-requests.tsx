"use client";

import { api } from "@backend/_generated/api";
import { useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChipGroup } from "@/components/ui/chip-group";
import { ACTIVE_PHASES, RequestRow } from "./request-row";

type Tab = "active" | "history";

export function MyRequests() {
  const data = useQuery(api.loans.myRequests);
  const sent = useSearchParams().get("sent") === "1";
  const [tab, setTab] = useState<Tab>("active");
  // Read once, so "x minutes ago" doesn't change while the page is open
  const [now] = useState(() => Date.now());

  const rows = data?.requests.filter((r) => ACTIVE_PHASES.includes(r.phase) === (tab === "active"));

  return (
    <div className="mt-6 flex flex-col gap-4">
      {sent && (
        <p role="status" className="rounded-lg bg-ok-bg px-4 py-3 text-ok-fg">
          Request sent. You&apos;ll get an email when they answer.
        </p>
      )}
      <ChipGroup
        label="Show"
        value={tab}
        onChange={setTab}
        options={[
          { value: "active", label: "Active" },
          { value: "history", label: "History" },
        ]}
      />
      {rows === undefined ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your requests">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-chip" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-muted">
          {tab === "active"
            ? "No open requests. Find a tool and ask to borrow it."
            : "Nothing in your history yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((request) => (
            <RequestRow key={request._id} request={request} now={now} />
          ))}
        </ul>
      )}
    </div>
  );
}
