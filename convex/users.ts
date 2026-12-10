import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";
import { role } from "./lib/validators";

// Creates or refreshes the signed-in user's record. It takes no arguments:
// everything comes from the verified token, so nobody can pick their own role.
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You must be signed in.");

    const profile = { name: identity.name, email: identity.email };
    const existing = await getCurrentUser(ctx);
    if (existing) {
      await ctx.db.patch(existing._id, profile);
      return existing._id;
    }

    return await ctx.db.insert("users", {
      ...profile,
      tokenIdentifier: identity.tokenIdentifier,
      role: "user",
      trustedLender: false,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const { _id, name, role, trustedLender } = user;
    return { _id, name, role, trustedLender };
  },
});

// Internal: the app cannot call this. Run it from the command line or dashboard.
export const setRole = internalMutation({
  args: { email: v.string(), role },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
    if (!user) throw new ConvexError("No user with that email.");

    await ctx.db.patch(user._id, { role: args.role });
  },
});
