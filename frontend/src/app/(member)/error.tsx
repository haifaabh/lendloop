"use client";

import { Button, ButtonLink } from "@/components/ui/button";

// Shown when a page fails, for example a mistyped tool address.
export default function MemberError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex max-w-md flex-col items-start gap-3 rounded-xl border border-line bg-card p-6">
      <h1 className="font-display text-xl font-bold">We couldn&apos;t open that page</h1>
      <p className="text-muted">The address may be wrong, or something went wrong on our side.</p>
      <div className="flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/tools" variant="outline">
          Find tools
        </ButtonLink>
      </div>
    </div>
  );
}
