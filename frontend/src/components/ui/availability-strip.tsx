import { cn } from "@/lib/cn";
import { formatDay, windowFrom } from "@/lib/dates";

// The next 14 days as small cells. Dark = booked, orange = the dates asked for.
export function AvailabilityStrip({
  today,
  booked,
  requested,
}: {
  today: string;
  booked: string[];
  requested?: { start: string; end: string };
}) {
  const days = windowFrom(today);
  const parts = [
    booked.length === 0
      ? "Free for the next 14 days"
      : `Booked on ${booked.map(formatDay).join(", ")}`,
    requested ? `Requested ${formatDay(requested.start)} to ${formatDay(requested.end)}` : "",
  ];

  return (
    <div>
      <div role="img" aria-label={parts.filter(Boolean).join(". ")} className="flex gap-0.5">
        {days.map((day) => {
          const isBooked = booked.includes(day);
          const isRequested = requested && requested.start <= day && day <= requested.end;
          return (
            <i
              key={day}
              className={cn(
                "h-4 flex-1 rounded-sm",
                isBooked ? "bg-ink" : isRequested ? "bg-accent" : "bg-chip",
              )}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true">
        <span>{formatDay(days[0])}</span>
        <span>{formatDay(days[days.length - 1])}</span>
      </div>
    </div>
  );
}
