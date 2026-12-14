"use client";

import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { useQuery } from "convex/react";
import { ButtonLink } from "@/components/ui/button";
import { ToolForm } from "./tool-form";

export function EditTool({ toolId }: { toolId: string }) {
  const tool = useQuery(api.tools.getMine, { toolId: toolId as Id<"tools"> });

  if (tool === undefined) {
    return <div className="mt-6 h-64 animate-pulse rounded-xl bg-chip" aria-busy="true" />;
  }

  if (tool === null) {
    return (
      <div className="mt-6 flex flex-col items-start gap-3 rounded-xl border border-line bg-card p-6">
        <p className="text-muted">That listing doesn&apos;t exist, or it isn&apos;t yours.</p>
        <ButtonLink href="/my/listings" variant="outline">
          Back to my listings
        </ButtonLink>
      </div>
    );
  }

  return (
    <ToolForm
      initial={{
        toolId: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        photoUrl: tool.photoUrl,
      }}
    />
  );
}
