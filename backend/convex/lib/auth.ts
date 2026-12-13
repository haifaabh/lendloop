import { ConvexError } from "convex/values";
import type { QueryCtx } from "../_generated/server";

// Every protected function starts with one of these checks.

export async function getCurrentUser(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

export async function requireUser(ctx: QueryCtx) {
  const user = await getCurrentUser(ctx);
  if (!user) throw new ConvexError("You must be signed in.");
  return user;
}

// Admins and members are separate: an admin cannot lend or borrow.
export async function requireMember(ctx: QueryCtx) {
  const user = await requireUser(ctx);
  if (user.role !== "user") {
    throw new ConvexError("Admins can't use member features.");
  }
  return user;
}

export async function requireAdmin(ctx: QueryCtx) {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw new ConvexError("Admins only.");
  return user;
}
