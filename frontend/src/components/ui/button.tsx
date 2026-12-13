import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "outline" | "danger";

const base =
  "inline-flex min-h-11 items-center justify-center rounded-lg border-[1.5px] px-5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary:
    "border-accent bg-accent text-white hover:border-accent-dark hover:bg-accent-dark",
  outline: "border-ink bg-transparent text-ink hover:bg-ink/5",
  danger: "border-danger bg-transparent text-danger hover:bg-danger/5",
};

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button type={type} className={cn(base, variants[variant], className)} {...props} />
  );
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...props} />;
}
