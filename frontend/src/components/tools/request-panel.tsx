"use client";

import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Field, inputClass } from "@/components/ui/field";
import { addDays, describeRange } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

// "Ask to borrow": the dates are checked here for quick feedback and again
// in Convex, which is the check that counts.
export function RequestPanel({
  toolId,
  ownerName,
  today,
}: {
  toolId: Id<"tools">;
  ownerName: string;
  today: string;
}) {
  const router = useRouter();
  const request = useMutation(api.loans.request);
  const [from, setFrom] = useState(addDays(today, 1));
  const [until, setUntil] = useState(addDays(today, 3));
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const valid = from !== "" && until !== "" && from >= today && until >= from;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!valid || sending) return;
    setSending(true);
    setError(null);
    try {
      await request({ toolId, startDate: from, endDate: until });
      router.push("/my/requests?sent=1");
    } catch (e) {
      setError(errorMessage(e));
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex h-fit flex-col gap-4 rounded-xl border border-line bg-card p-4 lg:sticky lg:top-6"
    >
      <h2 className="font-display text-lg font-bold">Ask to borrow</h2>
      <Field label="From">
        <input
          type="date"
          className={inputClass}
          value={from}
          min={today}
          onChange={(e) => {
            setFrom(e.target.value);
            if (until < e.target.value) setUntil(e.target.value);
          }}
        />
      </Field>
      <Field label="Until">
        <input
          type="date"
          className={inputClass}
          value={until}
          min={from || today}
          onChange={(e) => setUntil(e.target.value)}
        />
      </Field>
      {valid && <div className="font-mono text-sm">{describeRange(from, until)}</div>}
      <ErrorMessage>{error}</ErrorMessage>
      <Button type="submit" disabled={!valid || sending}>
        {sending ? "Sending…" : "Send request"}
      </Button>
      <p className="text-sm text-muted">{ownerName} is told about your request and answers in the app.</p>
    </form>
  );
}
