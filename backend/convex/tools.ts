import { query } from "./_generated/server";

// Public: anyone can call this, signed in or not. It returns only what the
// home page shows (photo, name, category), never owner details.
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status_category", (q) => q.eq("status", "active"))
      .order("desc")
      .take(12);

    return await Promise.all(
      tools.map(async (tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        photoUrl: tool.photoId ? await ctx.storage.getUrl(tool.photoId) : null,
      })),
    );
  },
});
