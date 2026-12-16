"use client";

import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { useQuery } from "convex/react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PhotoSlot } from "@/components/ui/photo-slot";
import { RequestPanel } from "./request-panel";
import { cn } from "@/lib/cn";
import { formatDay, windowFrom } from "@/lib/dates";
import { categoryLabels, conditionLabels } from "@/lib/labels";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .replace(/[^a-z]/gi, "")
    .slice(0, 2)
    .toUpperCase();
}

export function ToolDetail({ toolId }: { toolId: string }) {
  const result = useQuery(api.tools.get, { toolId: toolId as Id<"tools"> });

  if (result === undefined) {
    return <div className="h-72 animate-pulse rounded-xl bg-chip" aria-busy="true" />;
  }

  if (result === null) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-card p-6">
        <p className="text-muted">That tool isn&apos;t available any more.</p>
        <ButtonLink href="/tools" variant="outline">
          Back to Find tools
        </ButtonLink>
      </div>
    );
  }

  const { tool, today } = result;
  const days = windowFrom(today);
  const availableToday = !tool.booked.includes(today);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
    <article className="flex min-w-0 max-w-2xl flex-col gap-4">
      <PhotoSlot
        url={tool.photoUrl}
        alt={tool.name}
        label="Tool photo"
        className="h-48 w-full sm:h-60"
      />
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{tool.name}</h1>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={availableToday ? "ok" : "trusted"}>
          {availableToday ? "Available" : "On loan"}
        </Badge>
        <span className="text-sm text-muted">
          {categoryLabels[tool.category]} · {conditionLabels[tool.condition]} condition
        </span>
      </div>

      {tool.description && <p>{tool.description}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-chip text-sm font-bold"
        >
          {initials(tool.ownerName)}
        </span>
        <span className="font-semibold">{tool.ownerName}</span>
        {tool.ownerTrusted && <Badge tone="trusted">Trusted lender</Badge>}
      </div>

      <section aria-labelledby="next-days">
        <h2 id="next-days" className="font-display text-lg font-bold">
          Next 14 days
        </h2>
        <ol className="mt-2 grid grid-cols-7 gap-1">
          {days.map((day) => {
            const booked = tool.booked.includes(day);
            return (
              <li
                key={day}
                aria-label={`${formatDay(day)}, ${booked ? "booked" : "free"}`}
                className={cn(
                  "flex h-11 items-center justify-center rounded-md text-sm font-semibold",
                  booked ? "bg-ink text-cream" : "bg-chip",
                )}
              >
                {Number(day.slice(8))}
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-sm text-muted">Dark = booked.</p>
      </section>

      {tool.isMine && (
        <p className="rounded-lg bg-chip p-3 text-sm">
          This is your own listing.{" "}
          <Link href={`/my/listings/${tool._id}/edit`} className="font-semibold underline">
            Edit it
          </Link>
        </p>
      )}
    </article>
    {!tool.isMine && (
      <RequestPanel toolId={tool._id} ownerName={tool.ownerName} today={today} />
    )}
    </div>
  );
}
