"use client";

import { api } from "@backend/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { useMutation } from "convex/react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/field";
import { PhotoSlot } from "@/components/ui/photo-slot";
import { formatDay } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";
import { categoryLabels, conditionLabels } from "@/lib/labels";

type Listing = FunctionReturnType<typeof api.tools.listMine>[number];

export function ListingRow({ tool }: { tool: Listing }) {
  const remove = useMutation(api.tools.remove);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onLoan = tool.onLoanUntil !== null;

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      await remove({ toolId: tool._id });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <li className="rounded-xl border border-line bg-card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <PhotoSlot url={tool.photoUrl} alt={tool.name} className="h-14 w-14 shrink-0" />
        <div className="min-w-0 flex-1 basis-40">
          <div className="truncate text-[17px] font-semibold">{tool.name}</div>
          <div className="text-sm text-muted">
            {categoryLabels[tool.category]} · {conditionLabels[tool.condition]}
          </div>
        </div>
        {onLoan ? (
          <Badge tone="trusted">On loan until {formatDay(tool.onLoanUntil!)}</Badge>
        ) : (
          <Badge tone="ok">Available</Badge>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {onLoan && <span className="text-sm text-muted">Can&apos;t delete while on loan</span>}
          <ButtonLink
            href={`/my/listings/${tool._id}/edit`}
            variant="outline"
            className="min-h-9 px-4 text-sm"
          >
            Edit
          </ButtonLink>
          <Button
            variant="danger"
            className="min-h-9 px-4 text-sm"
            disabled={onLoan || busy}
            onClick={() => setConfirming(true)}
          >
            Delete
          </Button>
        </div>
      </div>

      {confirming && (
        <div
          role="alertdialog"
          aria-label={`Delete ${tool.name}`}
          className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-late-bg p-3 text-late-fg"
        >
          <span className="flex-1 basis-48 text-sm font-semibold">
            Delete “{tool.name}”? Pending requests for it will be declined.
          </span>
          <Button
            variant="danger"
            className="min-h-9 bg-danger px-4 text-sm text-white hover:bg-danger/90"
            disabled={busy}
            onClick={confirmDelete}
          >
            {busy ? "Deleting…" : "Yes, delete"}
          </Button>
          <Button
            variant="outline"
            className="min-h-9 px-4 text-sm"
            disabled={busy}
            onClick={() => setConfirming(false)}
          >
            Keep it
          </Button>
        </div>
      )}
      <div className="mt-2 empty:hidden">
        <ErrorMessage>{error}</ErrorMessage>
      </div>
    </li>
  );
}
