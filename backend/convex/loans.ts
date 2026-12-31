import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { audit } from "./lib/audit";
import {
  addDays,
  daysBetween,
  hasApprovedOverlap,
  isValidDay,
  loanPhase,
  overlaps,
  today,
} from "./lib/availability";
import { requireMember } from "./lib/auth";
import { enqueue } from "./lib/events";
import { publicName } from "./lib/names";

const MAX_LOAN_DAYS = 30;
const MAX_OPEN_REQUESTS = 10;

const notFound = () => new ConvexError("Request not found.");

// A loan the caller may act on as lender (owner of the tool) or borrower.
async function getLoanAsLender(ctx: QueryCtx, loanId: Id<"loans">, me: Doc<"users">) {
  const loan = await ctx.db.get(loanId);
  const tool = loan && (await ctx.db.get(loan.toolId));
  if (!loan || !tool || tool.ownerId !== me._id) throw notFound();
  return { loan, tool };
}

// ---- borrower ---------------------------------------------------------------

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const { startDate, endDate } = args;

    if (!isValidDay(startDate) || !isValidDay(endDate)) {
      throw new ConvexError("Choose valid dates.");
    }
    if (startDate < today()) throw new ConvexError("The start date can't be in the past.");
    if (endDate < startDate) throw new ConvexError("The end date must be on or after the start date.");
    if (daysBetween(startDate, endDate) > MAX_LOAN_DAYS) {
      throw new ConvexError(`You can borrow a tool for at most ${MAX_LOAN_DAYS} days.`);
    }

    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") throw new ConvexError("That tool isn't available.");
    if (tool.ownerId === me._id) throw new ConvexError("You can't borrow your own tool.");

    if (await hasApprovedOverlap(ctx, tool._id, startDate, endDate)) {
      throw new ConvexError("Those dates are already booked.");
    }

    // The same person asking twice for overlapping dates, and a flood of requests
    const mine = await ctx.db
      .query("loans")
      .withIndex("by_borrower_status", (q) => q.eq("borrowerId", me._id).eq("status", "pending"))
      .collect();
    if (mine.some((l) => l.toolId === tool._id && overlaps(startDate, endDate, l.startDate, l.endDate))) {
      throw new ConvexError("You already asked for these dates.");
    }
    if (mine.length >= MAX_OPEN_REQUESTS) {
      throw new ConvexError("You have too many open requests. Wait for answers or cancel some.");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      borrowerId: me._id,
      startDate,
      endDate,
      status: "pending",
    });
    await audit(ctx, me._id, "loan_requested", "loan", loanId);
    await enqueue(ctx, {
      eventType: "request_created",
      loanId,
      recipientId: tool.ownerId,
      idempotencyKey: `request_created:${loanId}`,
    });
    return loanId;
  },
});

export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan || loan.borrowerId !== me._id) throw notFound();
    if (loan.status !== "pending") {
      throw new ConvexError("Only a request that's still waiting can be cancelled.");
    }
    await ctx.db.patch(loan._id, { status: "cancelled" });
    await audit(ctx, me._id, "loan_cancelled", "loan", loan._id);
  },
});

// ---- lender -----------------------------------------------------------------

async function decide(ctx: MutationCtx, loanId: Id<"loans">, to: "approved" | "declined") {
  const me = await requireMember(ctx);
  const { loan, tool } = await getLoanAsLender(ctx, loanId, me);
  if (loan.status !== "pending") {
    throw new ConvexError("That request has already been answered.");
  }

  if (to === "approved") {
    if (tool.status !== "active") throw new ConvexError("That tool has been removed.");
    if (loan.endDate < today()) throw new ConvexError("Those dates have already passed.");
    if (await hasApprovedOverlap(ctx, tool._id, loan.startDate, loan.endDate, loan._id)) {
      throw new ConvexError("Those dates are no longer free.");
    }
    await ctx.db.patch(loan._id, { status: "approved", approvedAt: Date.now() });
  } else {
    await ctx.db.patch(loan._id, { status: "declined" });
  }
  await audit(ctx, me._id, to === "approved" ? "loan_approved" : "loan_declined", "loan", loan._id);
  await enqueue(ctx, {
    eventType: "request_status_changed",
    loanId: loan._id,
    recipientId: loan.borrowerId,
    idempotencyKey: `request_status_changed:${loan._id}:${to}`,
  });
}

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: (ctx, args) => decide(ctx, args.loanId, "approved"),
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: (ctx, args) => decide(ctx, args.loanId, "declined"),
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const me = await requireMember(ctx);
    const { loan } = await getLoanAsLender(ctx, args.loanId, me);
    if (loan.status !== "approved") {
      throw new ConvexError("Only a loan that's out can be marked returned.");
    }
    await ctx.db.patch(loan._id, { status: "returned", returnedAt: Date.now() });
    await audit(ctx, me._id, "loan_returned", "loan", loan._id);
  },
});

// ---- views ------------------------------------------------------------------

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMember(ctx);
    const now = today();
    const statuses = ["pending", "approved", "declined", "cancelled", "returned"] as const;

    const loans = (
      await Promise.all(
        statuses.map((status) =>
          ctx.db
            .query("loans")
            .withIndex("by_borrower_status", (q) => q.eq("borrowerId", me._id).eq("status", status))
            .order("desc")
            .take(50),
        ),
      )
    )
      .flat()
      .sort((a, b) => b._creationTime - a._creationTime);

    const rows = await Promise.all(
      loans.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        const owner = tool && (await ctx.db.get(tool.ownerId));
        return {
          _id: loan._id,
          toolName: tool?.name ?? "Removed tool",
          ownerName: owner ? publicName(owner) : "A neighbour",
          startDate: loan.startDate,
          endDate: loan.endDate,
          phase: loanPhase(loan, now),
          requestedAt: loan._creationTime,
        };
      }),
    );
    return { today: now, requests: rows };
  },
});

// Open requests and loans on the caller's tools.
async function openLoansOnMyTools(ctx: QueryCtx, me: Doc<"users">, status: "pending" | "approved") {
  const tools = await ctx.db
    .query("tools")
    .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
    .take(200);
  const perTool = await Promise.all(
    tools.map(async (tool) => ({
      tool,
      loans: await ctx.db
        .query("loans")
        .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", status))
        .collect(),
    })),
  );
  return perTool.flatMap(({ tool, loans }) => loans.map((loan) => ({ tool, loan })));
}

export const incomingCount = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMember(ctx);
    return (await openLoansOnMyTools(ctx, me, "pending")).length;
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireMember(ctx);
    const now = today();

    const pending = await openLoansOnMyTools(ctx, me, "pending");
    const approved = await openLoansOnMyTools(ctx, me, "approved");

    const requests = await Promise.all(
      pending.map(async ({ tool, loan }) => {
        const borrower = await ctx.db.get(loan.borrowerId);
        const booked: string[] = [];
        for (let i = 0; i < 14; i++) {
          const day = addDays(now, i);
          if (
            approved.some(
              (a) => a.tool._id === tool._id && a.loan.startDate <= day && day <= a.loan.endDate,
            )
          ) {
            booked.push(day);
          }
        }
        return {
          _id: loan._id,
          toolName: tool.name,
          borrowerName: borrower ? publicName(borrower) : "A neighbour",
          startDate: loan.startDate,
          endDate: loan.endDate,
          requestedAt: loan._creationTime,
          booked,
        };
      }),
    );

    const out = await Promise.all(
      approved.map(async ({ tool, loan }) => {
        const borrower = await ctx.db.get(loan.borrowerId);
        return {
          _id: loan._id,
          toolName: tool.name,
          borrowerName: borrower ? publicName(borrower) : "A neighbour",
          startDate: loan.startDate,
          endDate: loan.endDate,
          phase: loanPhase(loan, now),
          daysOverdue: loan.endDate < now ? daysBetween(loan.endDate, now) : 0,
        };
      }),
    );

    return {
      today: now,
      requests: requests.sort((a, b) => a.requestedAt - b.requestedAt),
      out: out.sort((a, b) => a.endDate.localeCompare(b.endDate)),
    };
  },
});
