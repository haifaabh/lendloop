import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalAction, internalMutation, type MutationCtx } from "./_generated/server";
import { today } from "./lib/availability";
import { publicName } from "./lib/names";
import { SIGNATURE_HEADER, sign, TIMESTAMP_HEADER } from "./lib/signing";

const MAX_DELIVERY_ATTEMPTS = 5;
// A claimed event is not handed out again during this window
const CLAIM_MS = 10 * 60 * 1000;

// Tells n8n there is something to send. The body holds only an event id:
// no names or addresses travel until n8n claims the event.
export const deliver = internalAction({
  args: { eventId: v.id("automationEvents"), attempt: v.number() },
  handler: async (ctx, { eventId, attempt }) => {
    const url = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.N8N_WEBHOOK_SECRET;
    if (!url || !secret) return;

    const body = JSON.stringify({ eventId });
    const timestamp = String(Math.floor(Date.now() / 1000));
    let ok = false;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [TIMESTAMP_HEADER]: timestamp,
          [SIGNATURE_HEADER]: await sign(secret, timestamp, body),
        },
        body,
      });
      ok = response.ok;
    } catch {
      ok = false;
    }
    if (ok) return;

    if (attempt < MAX_DELIVERY_ATTEMPTS) {
      // 1, 2, 4, 8 minutes
      await ctx.scheduler.runAfter(60_000 * 2 ** (attempt - 1), internal.notifications.deliver, {
        eventId,
        attempt: attempt + 1,
      });
    } else {
      await ctx.runMutation(internal.notifications.recordResult, {
        eventId,
        status: "failed",
        error: "n8n could not be reached",
      });
    }
  },
});

// The email for an event, or null if it no longer makes sense to send it.
async function compose(ctx: MutationCtx, event: Doc<"automationEvents">) {
  const loan = await ctx.db.get(event.loanId);
  const tool = loan && (await ctx.db.get(loan.toolId));
  const recipient = await ctx.db.get(event.recipientId);
  if (!loan || !tool || !recipient) return null;

  const dates = `${loan.startDate} to ${loan.endDate}`;
  const email = (subject: string, text: string) => ({ to: recipient.email, subject, text });

  if (event.eventType === "request_created") {
    const borrower = await ctx.db.get(loan.borrowerId);
    if (loan.status !== "pending" || !borrower) return null;
    return email(
      `${publicName(borrower)} wants to borrow your ${tool.name}`,
      `${publicName(borrower)} asked for your ${tool.name} from ${dates}.\n\nOpen LendLoop to approve or decline.`,
    );
  }

  const lender = await ctx.db.get(tool.ownerId);
  const lenderName = lender ? publicName(lender) : "The lender";

  if (event.eventType === "request_status_changed") {
    if (loan.status !== "approved" && loan.status !== "declined") return null;
    return email(
      `Your request for ${tool.name} was ${loan.status}`,
      loan.status === "approved"
        ? `${lenderName} approved your request for the ${tool.name}, ${dates}.\n\nArrange pickup with them.`
        : `${lenderName} declined your request for the ${tool.name}, ${dates}.`,
    );
  }

  if (loan.status !== "approved" || loan.endDate >= today()) return null;
  return email(
    `Please return the ${tool.name}`,
    `The ${tool.name} you borrowed from ${lenderName} was due on ${loan.endDate}.\n\nPlease return it and ask them to mark it returned.`,
  );
}

// n8n calls this just before sending. Only the first caller gets the email.
export const claim = internalMutation({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get(eventId);
    const skip = { send: false as const };
    if (!event || event.status === "sent") return skip;
    if (event.claimedAt && Date.now() - event.claimedAt < CLAIM_MS) return skip;

    const message = await compose(ctx, event);
    if (!message) {
      await ctx.db.patch(eventId, { status: "failed", lastError: "No longer needed" });
      return skip;
    }
    await ctx.db.patch(eventId, { claimedAt: Date.now(), attempts: event.attempts + 1 });
    return { send: true as const, ...message };
  },
});

// n8n's write-back. Safe to repeat: a sent event never changes again.
export const recordResult = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { eventId, status, error }) => {
    const event = await ctx.db.get(eventId);
    if (!event || event.status === "sent") return;
    await ctx.db.patch(
      eventId,
      status === "sent"
        ? { status, deliveredAt: Date.now(), lastError: undefined }
        : { status, lastError: error?.slice(0, 300), claimedAt: undefined },
    );
  },
});

// The daily job: one reminder per overdue loan per day, however often it runs.
export const dueReminders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const day = today();
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status_endDate", (q) => q.eq("status", "approved").lt("endDate", day))
      .take(500);

    const eventIds: Id<"automationEvents">[] = [];
    for (const loan of overdue) {
      const eventId = await enqueueReminder(ctx, loan, day);
      const event = await ctx.db.get(eventId);
      if (event && event.status !== "sent") eventIds.push(eventId);
    }
    return eventIds;
  },
});

// The job that asks for reminders delivers them itself, so no webhook is sent.
async function enqueueReminder(ctx: MutationCtx, loan: Doc<"loans">, day: string) {
  const idempotencyKey = `overdue_reminder:${loan._id}:${day}`;
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotencyKey", (q) => q.eq("idempotencyKey", idempotencyKey))
    .unique();
  return (
    existing?._id ??
    (await ctx.db.insert("automationEvents", {
      eventType: "overdue_reminder",
      loanId: loan._id,
      recipientId: loan.borrowerId,
      idempotencyKey,
      status: "pending",
      attempts: 0,
    }))
  );
}
