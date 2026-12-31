import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

// Records that someone should be told something, exactly once per key, and asks
// n8n to deliver it. Runs inside the mutation that caused it, so the event
// exists only if that change was saved.
export async function enqueue(
  ctx: MutationCtx,
  event: {
    eventType: Doc<"automationEvents">["eventType"];
    loanId: Id<"loans">;
    recipientId: Id<"users">;
    idempotencyKey: string;
  },
): Promise<Id<"automationEvents">> {
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotencyKey", (q) => q.eq("idempotencyKey", event.idempotencyKey))
    .unique();
  if (existing) return existing._id;

  const eventId = await ctx.db.insert("automationEvents", {
    ...event,
    status: "pending",
    attempts: 0,
  });
  // Without n8n configured the event just stays pending
  if (process.env.N8N_WEBHOOK_URL) {
    await ctx.scheduler.runAfter(0, internal.notifications.deliver, { eventId, attempt: 1 });
  }
  return eventId;
}
