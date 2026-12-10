import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  automationEventType,
  category,
  condition,
  loanStatus,
  role,
} from "./lib/validators";

export default defineSchema({
  users: defineTable({
    // Identifies the Clerk account. Set by the server, never by the browser.
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    role,
    trustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category,
    condition,
    description: v.string(),
    // Hidden rather than deleted, so loan history survives
    removed: v.boolean(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_removed_and_category", ["removed", "category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    // Calendar days as YYYY-MM-DD
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
  })
    .index("by_tool_and_status", ["toolId", "status"])
    .index("by_owner", ["ownerId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status_and_endDate", ["status", "endDate"]),

  automationEvents: defineTable({
    loanId: v.id("loans"),
    type: automationEventType,
    // A retry reuses the key, so it cannot create a second record
    idempotencyKey: v.string(),
    outcome: v.union(v.literal("sent"), v.literal("failed")),
  })
    .index("by_idempotencyKey", ["idempotencyKey"])
    .index("by_loan", ["loanId"]),
});
