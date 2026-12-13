import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const tones = {
  ok: "bg-ok-bg text-ok-fg",
  late: "bg-late-bg text-late-fg",
  pending: "bg-pending-bg text-pending-fg",
  trusted: "bg-trusted-bg text-trusted-fg",
  failed: "bg-late-bg text-late-fg",
  neutral: "bg-chip text-ink",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-md px-2 py-0.5 text-xs font-semibold",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
