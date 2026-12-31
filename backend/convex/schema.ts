import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  eventStatus,
  eventType,
  loanStatus,
  toolCategory,
  toolCondition,
  toolStatus,
  userRole,
} from "./lib/validators";

export default defineSchema({
  users: defineTable({
    // Clerk subject. Unique: enforced in users.store, since Convex has no unique indexes.
    clerkId: v.string(),
    // PII: only sent to n8n when needed
    email: v.string(),
    // Full name from the Clerk token. Other members only ever see publicName().
    name: v.optional(v.string()),
    // Stored here, not in Clerk claims, so a demotion takes effect immediately
    role: userRole,
    trustedLender: v.boolean(),
  }).index("by_clerkId", ["clerkId"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: toolCategory,
    condition: toolCondition,
    description: v.optional(v.string()),
    // Optional photo, kept in Convex file storage
    photoId: v.optional(v.id("_storage")),
    status: toolStatus,
    // Set on soft delete
    removedAt: v.optional(v.number()),
  })
    .index("by_owner", ["ownerId"])
    .index("by_status_category", ["status", "category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    // The lender is tools.ownerId, deliberately not duplicated here
    borrowerId: v.id("users"),
    // Calendar days as YYYY-MM-DD
    startDate: v.string(),
    // Overdue = approved, not returned, endDate before today
    endDate: v.string(),
    status: loanStatus,
    approvedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower_status", ["borrowerId", "status"])
    .index("by_status_endDate", ["status", "endDate"]),

  automationEvents: defineTable({
    eventType,
    loanId: v.id("loans"),
    recipientId: v.id("users"),
    // e.g. reminder:{loanId}:{YYYY-MM-DD}. Unique: enforced in the mutation
    // that records the event, so a retry cannot create a second one.
    idempotencyKey: v.string(),
    status: eventStatus,
    attempts: v.number(),
    // Set while n8n is sending, so a second run can't send the same email
    claimedAt: v.optional(v.number()),
    deliveredAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
  })
    .index("by_idempotencyKey", ["idempotencyKey"])
    .index("by_loan", ["loanId"]),

  // Append-only: only internal mutations insert here
  auditLogs: defineTable({
    actorId: v.id("users"),
    // e.g. listing_removed, role_changed, trusted_lender_set, loan_approved
    action: v.string(),
    entityType: v.string(),
    entityId: v.string(),
    // No PII
    metadata: v.optional(
      v.record(
        v.string(),
        v.union(v.string(), v.number(), v.boolean(), v.null()),
      ),
    ),
  })
    .index("by_actor", ["actorId"])
    .index("by_entity", ["entityType", "entityId"]),
});
