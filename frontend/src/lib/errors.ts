import { ConvexError } from "convex/values";

// Our Convex functions throw ConvexError("plain sentence") for expected
// problems, so those are safe to show. Anything else is hidden.
export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError && typeof error.data === "string") {
    return error.data;
  }
  return "Something went wrong. Please try again.";
}

export function formatDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
  });
}
