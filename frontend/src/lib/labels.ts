import type { Doc } from "@backend/_generated/dataModel";

export const categoryLabels: Record<Doc<"tools">["category"], string> = {
  power_tools: "Power tools",
  hand_tools: "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

export const conditionLabels: Record<Doc<"tools">["condition"], string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  worn: "Worn",
};
