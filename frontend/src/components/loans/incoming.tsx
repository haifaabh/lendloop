"use client";

import { api } from "@backend/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { AvailabilityStrip } from "@/components/ui/availability-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/field";
import { describeRange, formatDay, timeAgo } from "@/lib/dates";
import { errorMessage } from "@/lib/errors";

type Data = FunctionReturnType<typeof api.loans.incoming>;
type Pending = Data["requests"][number];
type Out = Data["out"][number];

// Runs a mutation with a busy flag and a visible error.
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function PendingRow({ request, today, now }: { request: Pending; today: string; now: number }) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const { busy, error, run } = useAction();

  return (
    <li className="rounded-xl border border-line bg-card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-44">
          <div className="truncate text-[17px] font-semibold">{request.toolName}</div>
          <div className="text-sm text-muted">
            {request.borrowerName} · asked {timeAgo(request.requestedAt, now)}
          </div>
          <div className="font-mono text-sm">{describeRange(request.startDate, request.endDate)}</div>
        </div>
        <div className="order-last w-full sm:order-none sm:w-56">
          <AvailabilityStrip
            today={today}
            booked={request.booked}
            requested={{ start: request.startDate, end: request.endDate }}
          />
        </div>
        <div className="flex gap-2">
          <Button className="min-h-9 px-4 text-sm" disabled={busy} onClick={() => run(() => approve({ loanId: request._id }))}>
            Approve
          </Button>
          <Button variant="danger" className="min-h-9 px-4 text-sm" disabled={busy} onClick={() => run(() => decline({ loanId: request._id }))}>
            Decline
          </Button>
        </div>
      </div>
      {error && (
        <div className="mt-2">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}
    </li>
  );
}

function OutRow({ loan }: { loan: Out }) {
  const markReturned = useMutation(api.loans.markReturned);
  const { busy, error, run } = useAction();

  const badge =
    loan.phase === "overdue" ? (
      <Badge tone="late">
        {loan.daysOverdue} day{loan.daysOverdue === 1 ? "" : "s"} overdue
      </Badge>
    ) : loan.phase === "approved" ? (
      <Badge tone="pending">Starts {formatDay(loan.startDate)}</Badge>
    ) : (
      <Badge tone="ok">Due {formatDay(loan.endDate)}</Badge>
    );

  return (
    <li className="rounded-xl border border-line bg-card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-44">
          <div className="truncate text-[17px] font-semibold">{loan.toolName}</div>
          <div className="text-sm text-muted">{loan.borrowerName}</div>
          <div className="mt-1">{badge}</div>
        </div>
        <Button
          variant="outline"
          className="min-h-9 px-4 text-sm"
          disabled={busy}
          onClick={() => run(() => markReturned({ loanId: loan._id }))}
        >
          Mark returned
        </Button>
      </div>
      {error && (
        <div className="mt-2">
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      )}
    </li>
  );
}

export function Incoming() {
  const data = useQuery(api.loans.incoming);
  const [now] = useState(() => Date.now());

  if (data === undefined) {
    return (
      <div className="mt-6 flex flex-col gap-3" aria-busy="true" aria-label="Loading requests">
        {[0, 1].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-chip" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <section aria-labelledby="needs-answer" className="flex flex-col gap-3">
        <h2 id="needs-answer" className="flex items-center gap-2 font-display text-lg font-bold">
          Needs your answer
          {data.requests.length > 0 && (
            <span className="rounded-full bg-accent px-2 text-sm text-white">{data.requests.length}</span>
          )}
        </h2>
        {data.requests.length === 0 ? (
          <p className="rounded-xl border border-line bg-card p-6 text-muted">
            No one is waiting on you.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.requests.map((r) => (
              <PendingRow key={r._id} request={r} today={data.today} now={now} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="out-on-loan" className="flex flex-col gap-3">
        <h2 id="out-on-loan" className="font-display text-lg font-bold">
          Out on loan
        </h2>
        {data.out.length === 0 ? (
          <p className="rounded-xl border border-line bg-card p-6 text-muted">
            None of your tools are out right now.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.out.map((loan) => (
              <OutRow key={loan._id} loan={loan} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
