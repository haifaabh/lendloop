import type { FunctionReturnType } from "convex/server";
import type { api } from "@backend/_generated/api";
import { AvailabilityStrip } from "@/components/ui/availability-strip";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PhotoSlot } from "@/components/ui/photo-slot";
import { categoryLabels, conditionLabels } from "@/lib/labels";

export type FoundTool = FunctionReturnType<typeof api.tools.search>["tools"][number];

// A neighbour's tool in the Find tools list.
export function ToolRow({ tool, today }: { tool: FoundTool; today: string }) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card p-3">
      <PhotoSlot url={tool.photoUrl} alt={tool.name} className="h-14 w-14 shrink-0" />
      <div className="min-w-0 flex-1 basis-44">
        <div className="truncate text-[17px] font-semibold">{tool.name}</div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted">
          <span>
            {categoryLabels[tool.category]} · {conditionLabels[tool.condition]} · {tool.ownerName}
          </span>
          {tool.ownerTrusted && <Badge tone="trusted">Trusted</Badge>}
        </div>
      </div>
      <div className="order-last w-full sm:order-none sm:w-56">
        <AvailabilityStrip today={today} booked={tool.booked} />
      </div>
      <ButtonLink
        href={`/tools/${tool._id}`}
        variant="outline"
        className="min-h-9 px-4 text-sm"
      >
        View and ask
      </ButtonLink>
    </li>
  );
}
