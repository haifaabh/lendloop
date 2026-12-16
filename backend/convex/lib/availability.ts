import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

// Dates are calendar days as YYYY-MM-DD strings. Because of that format,
// comparing two of them as plain strings compares them as dates.

export const WINDOW_DAYS = 14;

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

// Days of the next two weeks that an approved loan covers. Only approved loans
// count: a pending request holds nothing until the lender approves it.
// A loan that is overdue (not returned, end date passed) still blocks today.
export async function bookedDays(
  ctx: QueryCtx,
  toolId: Id<"tools">,
  from: string,
): Promise<string[]> {
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();

  const booked: string[] = [];
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const day = addDays(from, i);
    const covered = loans.some((loan) => {
      const end = loan.endDate < from ? from : loan.endDate;
      return loan.startDate <= day && day <= end;
    });
    if (covered) booked.push(day);
  }
  return booked;
}

export function isValidDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

// Whole days from `from` to `to`. Dec 20 to Dec 23 is 3.
export function daysBetween(from: string, to: string): number {
  const ms = new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

// Two ranges overlap if each starts on or before the other ends.
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

// Is any approved loan of this tool in the way of these dates?
// An overdue loan counts as running through today.
export async function hasApprovedOverlap(
  ctx: QueryCtx,
  toolId: Id<"tools">,
  start: string,
  end: string,
  ignoreLoanId?: Id<"loans">,
): Promise<boolean> {
  const now = today();
  const loans = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
  return loans.some(
    (loan) =>
      loan._id !== ignoreLoanId &&
      overlaps(start, end, loan.startDate, loan.endDate < now ? now : loan.endDate),
  );
}

export type LoanPhase =
  | "pending"
  | "approved"
  | "on_loan"
  | "overdue"
  | "declined"
  | "cancelled"
  | "returned";

// What a loan means today. "approved" = approved but not started yet.
export function loanPhase(
  loan: { status: string; startDate: string; endDate: string },
  now: string,
): LoanPhase {
  if (loan.status !== "approved") return loan.status as LoanPhase;
  if (loan.endDate < now) return "overdue";
  return loan.startDate <= now ? "on_loan" : "approved";
}
