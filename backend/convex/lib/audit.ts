import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

// Append-only record of who did what. Metadata must never hold personal data.
export async function audit(
  ctx: MutationCtx,
  actorId: Id<"users">,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Record<string, string | number | boolean | null>,
) {
  await ctx.db.insert("auditLogs", { actorId, action, entityType, entityId, metadata });
}
