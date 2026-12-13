import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/cn";

const tabs = [
  { mode: "sign-in", href: "/sign-in", label: "Sign in" },
  { mode: "sign-up", href: "/sign-up", label: "Create account" },
] as const;

// Brand on one side, the Clerk form on the other. Stacks on small screens.
export function AuthShell({
  mode,
  children,
}: {
  mode: "sign-in" | "sign-up";
  children: ReactNode;
}) {
  return (
    <main className="min-h-dvh lg:flex">
      <section className="flex flex-col gap-4 px-6 py-8 sm:px-12 lg:flex-1 lg:justify-between lg:py-14">
        <Logo />
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Your neighbors have the tools.
          </h1>
          <p className="max-w-md text-lg text-muted">
            Sign in to ask for dates, or list what you can lend.
          </p>
        </div>
      </section>

      <section className="flex flex-col items-center gap-4 bg-sand px-4 py-8 sm:px-12 sm:py-10 lg:w-[560px] lg:flex-none lg:justify-center">
        <nav
          aria-label="Account"
          className="flex w-full max-w-[400px] overflow-hidden rounded-[10px] border-[1.5px] border-ink"
        >
          {tabs.map((tab) => (
            <Link
              key={tab.mode}
              href={tab.href}
              aria-current={tab.mode === mode ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-1 items-center justify-center",
                tab.mode === mode ? "bg-ink text-cream" : "hover:bg-ink/5",
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        {children}
        <p className="text-sm text-muted">Sign-in is handled securely by Clerk.</p>
      </section>
    </main>
  );
}
