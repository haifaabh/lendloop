import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";
import { publicName } from "./lib/names";
import { userRole } from "./lib/validators";

// Creates or refreshes the signed-in user's record. It takes no arguments:
// everything comes from the verified token, so nobody can pick their own role.
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You must be signed in.");
    if (!identity.email) {
      throw new ConvexError(
        "Your sign-in has no email. Add the email claim to the Clerk session token.",
      );
    }

    const existing = await getCurrentUser(ctx);
    if (existing) {
      await ctx.db.patch(existing._id, {
        email: identity.email,
        name: identity.name,
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      email: identity.email,
      name: identity.name,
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

    const { _id, role, trustedLender } = user;
    return { _id, role, trustedLender, displayName: publicName(user) };
  },
});

// Internal: the app cannot call this. Run it from the command line or dashboard.
export const setRole = internalMutation({
  args: { email: v.string(), role: userRole },
  handler: async (ctx, args) => {
    // Admin-only command on a small table, so a scan is fine here
    const user = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("email"), args.email))
      .unique();
    if (!user) throw new ConvexError("No user with that email.");

    await ctx.db.patch(user._id, { role: args.role });
  },
});
