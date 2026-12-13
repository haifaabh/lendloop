import Image from "next/image";
import { cn } from "@/lib/cn";

// A tool photo, or a neutral placeholder when there is none.
export function PhotoSlot({
  url,
  alt = "",
  label = "Photo",
  className,
}: {
  url?: string | null;
  alt?: string;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-lg bg-chip text-xs text-muted",
        className,
      )}
    >
      {url ? (
        <Image src={url} alt={alt} fill unoptimized className="object-cover" />
      ) : (
        <span>{label}</span>
      )}
    </div>
  );
}
