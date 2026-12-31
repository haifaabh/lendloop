import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { bookedDays, today } from "./lib/availability";
import { requireMember } from "./lib/auth";
import { enqueue } from "./lib/events";
import { publicName } from "./lib/names";
import { toolCategory, toolCondition } from "./lib/validators";

const NAME_MAX = 80;
const DESCRIPTION_MAX = 500;
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png"];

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

// ---- helpers -------------------------------------------------------------

function cleanFields(input: { name: string; description?: string }) {
  const name = input.name.trim();
  if (name.length === 0) throw new ConvexError("Give the tool a name.");
  if (name.length > NAME_MAX) {
    throw new ConvexError(`The name can be at most ${NAME_MAX} characters.`);
  }
  const description = input.description?.trim() || undefined;
  if (description && description.length > DESCRIPTION_MAX) {
    throw new ConvexError(
      `The description can be at most ${DESCRIPTION_MAX} characters.`,
    );
  }
  return { name, description };
}

// The upload goes straight to storage, so type and size can only be checked
// after the fact.
async function checkPhoto(ctx: MutationCtx, photoId: Id<"_storage">) {
  const file = await ctx.db.system.get("_storage", photoId);
  if (
    !file ||
    !PHOTO_TYPES.includes(file.contentType ?? "") ||
    file.size > PHOTO_MAX_BYTES
  ) {
    throw new ConvexError("The photo must be a JPG or PNG up to 5 MB.");
  }
}

// Same error for "missing" and "someone else's", so ids can't be probed.
async function getOwnTool(ctx: QueryCtx, toolId: Id<"tools">, ownerId: Id<"users">) {
  const tool = await ctx.db.get(toolId);
  if (!tool || tool.ownerId !== ownerId || tool.status !== "active") {
    throw new ConvexError("Tool not found.");
  }
  return tool;
}

async function toOwnerView(ctx: QueryCtx, tool: Doc<"tools">) {
  const loan = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) =>
      q.eq("toolId", tool._id).eq("status", "approved"),
    )
    .first();
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description ?? "",
    photoUrl: tool.photoId ? await ctx.storage.getUrl(tool.photoId) : null,
    onLoanUntil: loan?.endDate ?? null,
  };
}

// ---- member functions ----------------------------------------------------

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMember(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: toolCategory,
    condition: toolCondition,
    description: v.optional(v.string()),
    photoId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const { name, description } = cleanFields(args);
    if (args.photoId) await checkPhoto(ctx, args.photoId);

    return await ctx.db.insert("tools", {
      ownerId: me._id,
      name,
      category: args.category,
      condition: args.condition,
      description,
      photoId: args.photoId,
      status: "active",
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: toolCategory,
    condition: toolCondition,
    description: v.optional(v.string()),
    // undefined keeps the current photo, null removes it, an id replaces it
    photo: v.optional(v.union(v.id("_storage"), v.null())),
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const tool = await getOwnTool(ctx, args.toolId, me._id);
    const { name, description } = cleanFields(args);

    let photoId = tool.photoId;
    if (args.photo !== undefined && args.photo !== tool.photoId) {
      if (args.photo) await checkPhoto(ctx, args.photo);
      if (tool.photoId) await ctx.storage.delete(tool.photoId);
      photoId = args.photo ?? undefined;
    }

    await ctx.db.patch(tool._id, {
      name,
      category: args.category,
      condition: args.condition,
      description,
      photoId,
    });
  },
});

// Soft delete: loans keep their history.
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const tool = await getOwnTool(ctx, args.toolId, me._id);

    const onLoan = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", tool._id).eq("status", "approved"),
      )
      .first();
    if (onLoan) throw new ConvexError("Can't delete while on loan.");

    // Nobody is left waiting on a tool that no longer exists
    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", tool._id).eq("status", "pending"),
      )
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, { status: "declined" });
      await enqueue(ctx, {
        eventType: "request_status_changed",
        loanId: loan._id,
        recipientId: loan.borrowerId,
        idempotencyKey: `request_status_changed:${loan._id}:declined`,
      });
    }

    await ctx.db.patch(tool._id, { status: "removed", removedAt: Date.now() });
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMember(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .take(200);

    return await Promise.all(
      tools.filter((t) => t.status === "active").map((t) => toOwnerView(ctx, t)),
    );
  },
});

// For the edit form. Null when it isn't yours, so the page can show "not found".
export const getMine = query({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.ownerId !== me._id || tool.status !== "active") return null;
    return await toOwnerView(ctx, tool);
  },
});

// ---- finding tools to borrow ------------------------------------------------

// What a neighbour sees about someone else's tool. The owner appears only as
// publicName ("Karim B.") and a Trusted flag, never a full name or email.
async function toNeighbourView(ctx: QueryCtx, tool: Doc<"tools">, me: Doc<"users">, from: string) {
  const owner = await ctx.db.get(tool.ownerId);
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description ?? "",
    photoUrl: tool.photoId ? await ctx.storage.getUrl(tool.photoId) : null,
    ownerName: owner ? publicName(owner) : "A neighbour",
    ownerTrusted: owner?.trustedLender ?? false,
    isMine: tool.ownerId === me._id,
    booked: await bookedDays(ctx, tool._id, from),
  };
}

// Tools from other members, with their next 14 days of availability.
export const search = query({
  args: {
    category: v.optional(toolCategory),
    text: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const from = today();
    const needle = args.text?.trim().toLowerCase();
    const category = args.category;

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status_category", (q) =>
        category ? q.eq("status", "active").eq("category", category) : q.eq("status", "active"),
      )
      .order("desc")
      .take(200);

    const matches = tools.filter(
      (t) => t.ownerId !== me._id && (!needle || t.name.toLowerCase().includes(needle)),
    );

    return {
      today: from,
      tools: await Promise.all(matches.map((t) => toNeighbourView(ctx, t, me, from))),
    };
  },
});

// One tool for its page. Null when it doesn't exist or was removed.
export const get = query({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") return null;
    const from = today();
    return { today: from, tool: await toNeighbourView(ctx, tool, me, from) };
  },
});
