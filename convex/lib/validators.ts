import { v } from "convex/values";

// Shared by the schema and by function arguments.

export const userRole = v.union(v.literal("user"), v.literal("admin"));

export const toolCategory = v.union(
  v.literal("power_tools"),
  v.literal("hand_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);

export const toolCondition = v.union(
  v.literal("new"),
  v.literal("good"),
  v.literal("fair"),
  v.literal("worn"),
);

// "removed" is a soft delete: loans keep their history
export const toolStatus = v.union(v.literal("active"), v.literal("removed"));

export const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

export const eventType = v.union(
  v.literal("request_created"),
  v.literal("request_status_changed"),
  v.literal("overdue_reminder"),
);

export const eventStatus = v.union(
  v.literal("pending"),
  v.literal("sent"),
  v.literal("failed"),
);
