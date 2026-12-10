import { v } from "convex/values";

// Shared by the schema and by function arguments
export const role = v.union(v.literal("admin"), v.literal("user"));

export const category = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);

export const condition = v.union(
  v.literal("new"),
  v.literal("good"),
  v.literal("fair"),
  v.literal("worn"),
);

export const loanStatus = v.union(
  v.literal("requested"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
);

export const automationEventType = v.union(
  v.literal("request_notification"),
  v.literal("overdue_reminder"),
);
