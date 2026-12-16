import { ConvexError } from "convex/values";

// Our Convex functions throw ConvexError("plain sentence") for expected
// problems, so those are safe to show. Anything else is hidden.
export function errorMessage(error: unknown): string {
  if (error instanceof ConvexError && typeof error.data === "string") {
    return error.data;
  }
  return "Something went wrong. Please try again.";
}
