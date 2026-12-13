import type { Doc } from "@backend/_generated/dataModel";
import { PhotoSlot } from "@/components/ui/photo-slot";
import { categoryLabels } from "@/lib/labels";

// What the public sees: photo, name and category. Nothing else.
export function ToolCard({
  name,
  category,
  photoUrl,
}: {
  name: string;
  category: Doc<"tools">["category"];
  photoUrl: string | null;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border-[1.5px] border-ink bg-card p-2.5">
      <PhotoSlot url={photoUrl} alt={name} className="h-24 w-full" />
      <div>
        <div className="text-[17px] font-semibold leading-tight">{name}</div>
        <div className="text-[13px] text-muted">{categoryLabels[category]}</div>
      </div>
    </div>
  );
}
