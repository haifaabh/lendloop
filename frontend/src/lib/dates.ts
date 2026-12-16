// Calendar days are YYYY-MM-DD strings, the same format the backend uses.

export const WINDOW_DAYS = 14;

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function windowFrom(day: string): string[] {
  return Array.from({ length: WINDOW_DAYS }, (_, i) => addDays(day, i));
}

// "Dec 18"
export function formatDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
  });
}

// Whole days from `from` to `to`. Dec 20 to Dec 23 is 3.
export function daysBetween(from: string, to: string): number {
  const ms = new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

// "Dec 20 to Dec 23 · 3 days"
export function describeRange(start: string, end: string): string {
  const n = daysBetween(start, end);
  const length = n === 0 ? "Same day" : n === 1 ? "1 day" : `${n} days`;
  return `${formatDay(start)} to ${formatDay(end)} · ${length}`;
}

export function timeAgo(then: number, now: number): string {
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
