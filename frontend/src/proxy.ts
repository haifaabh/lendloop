import { clerkMiddleware } from "@clerk/nextjs/server";

// Makes Clerk auth available on the server. No routes are protected yet.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    // Clerk frontend API proxy
    "/__clerk/(.*)",
  ],
};
