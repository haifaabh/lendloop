"use client";

import { api } from "@backend/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { useMutation } from "convex/react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/field";
import { describeRange, formatDay, timeAgo } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

export type MyRequest = FunctionReturnType<typeof api.loans.myRequests>["requests"][number];

export const ACTIVE_PHASES: MyRequest["phase"][] = ["pending", "approved", "on_loan", "overdue"];

function status(request: MyRequest, now: number) {
  switch (request.phase) {
    case "pending":
      return { tone: "pending", label: "Waiting for answer", note: `Sent ${timeAgo(request.requestedAt, now)}` } as const;
    case "approved":
      return { tone: "ok", label: "Approved", note: `Arrange pickup with ${request.ownerName}` } as const;
    case "on_loan":
      return { tone: "ok", label: "On loan", note: `Due ${formatDay(request.endDate)}` } as const;
    case "overdue":
      return { tone: "late", label: "Overdue", note: `Was due ${formatDay(request.endDate)}. Please return it.` } as const;
    case "declined":
      return { tone: "failed", label: "Declined", note: "" } as const;
    case "cancelled":
      return { tone: "neutral", label: "Cancelled", note: "" } as const;
    case "returned":
      return { tone: "neutral", label: "Returned", note: "" } as const;
  }
}

export function RequestRow({ request, now }: { request: MyRequest; now: number }) {
  const cancel = useMutation(api.loans.cancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = status(request, now);

  async function onCancel() {
    setBusy(true);
    setError(null);
    try {
      await cancel({ loanId: request._id });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border border-line bg-card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-44">
          <div className="truncate text-[17px] font-semibold">{request.toolName}</div>
          <div className="text-sm text-muted">From {request.ownerName}</div>
          <div className="font-mono text-sm">{describeRange(request.startDate, request.endDate)}</div>
        </div>
        <div className="flex flex-col items-start gap-1">
          <Badge tone={s.tone}>{s.label}</Badge>
          {s.note && <span className="text-sm text-muted">{s.note}</span>}
        </div>
        {request.phase === "pending" && (
          <Button variant="danger" className="min-h-9 px-4 text-sm" disabled={busy} onClick={onCancel}>
            {busy ? "Cancelling…" : "Cancel request"}
          </Button>
        )}
      </div>
      {error && (
        <div className="mt-2">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}
    </li>
  );
}
