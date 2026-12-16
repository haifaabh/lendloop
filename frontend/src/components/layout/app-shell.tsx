"use client";

import { api } from "@backend/_generated/api";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/cn";
import { activeHref, adminNav, memberNav } from "./nav-config";
import { UserFooter } from "./user-footer";

type Variant = "member" | "admin";

// Number of requests waiting for the lender's answer. Members only.
function IncomingCount() {
  const count = useQuery(api.loans.incomingCount);
  if (!count) return null;
  return (
    <span
      className="ml-auto rounded-full bg-accent px-2 text-xs font-bold text-white"
      aria-label={`${count} waiting`}
    >
      {count}
    </span>
  );
}

function SidebarContent({
  variant,
  onNavigate,
}: {
  variant: Variant;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const groups = variant === "admin" ? adminNav : memberNav;
  const current = activeHref(groups, pathname);

  return (
    <div className="flex h-full flex-col gap-5 p-4 text-side-text">
      <div className="flex flex-col items-start gap-2 px-3 pt-2">
        <Logo
          href={variant === "admin" ? "/admin" : "/tools"}
          className="text-cream"
        />
        {variant === "admin" && <Badge tone="trusted">Admin console</Badge>}
      </div>
      <nav aria-label="Main" className="flex flex-col gap-5">
        {groups.map((group, i) => (
          <div key={group.heading ?? i} className="flex flex-col gap-1">
            {group.heading && (
              <div className="px-3 text-xs uppercase tracking-widest text-side-muted">
                {group.heading}
              </div>
            )}
            {group.items.map((item) => {
              const active = item.href === current;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3",
                    active
                      ? "bg-cream font-semibold text-ink"
                      : "text-side-text hover:bg-white/10",
                  )}
                >
                  {item.label}
                  {variant === "member" && item.href === "/my/incoming" && <IncomingCount />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <UserFooter />
    </div>
  );
}

// Sidebar on wide screens, top bar with a slide-in menu on small ones.
export function AppShell({
  variant,
  children,
}: {
  variant: Variant;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const surface = variant === "admin" ? "bg-admin" : "bg-ink";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-dvh md:flex">
      <header
        className={cn(
          "sticky top-0 z-30 flex h-14 items-center justify-between px-4 md:hidden",
          surface,
        )}
      >
        <Logo
          href={variant === "admin" ? "/admin" : "/tools"}
          className="text-cream"
        />
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(true)}
          className="flex size-11 items-center justify-center rounded-lg text-cream hover:bg-white/10"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <aside
        className={cn(
          "hidden w-58 flex-none md:sticky md:top-0 md:block md:h-dvh md:overflow-y-auto",
          surface,
        )}
      >
        <SidebarContent variant={variant} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/50"
          />
          <aside
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className={cn("absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto", surface)}
          >
            <SidebarContent variant={variant} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:p-10">
        {children}
      </main>
    </div>
  );
}
