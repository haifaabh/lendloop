import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("font-display text-[22px] font-bold tracking-tight", className)}
    >
      LendLoop
    </Link>
  );
}
