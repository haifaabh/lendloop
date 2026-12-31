import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction, type ActionCtx } from "./_generated/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "./lib/signing";

// The only routes reachable without a Clerk sign-in. All three are for n8n and
// reject anything that isn't signed with the shared secret.

const http = httpRouter();

function signedRoute(
  path: string,
  handle: (ctx: ActionCtx, body: Record<string, unknown>) => Promise<unknown>,
) {
  http.route({
    path,
    method: "POST",
    handler: httpAction(async (ctx, request) => {
      const raw = await request.text();
      const valid = await verify(
        process.env.N8N_WEBHOOK_SECRET,
        request.headers.get(TIMESTAMP_HEADER),
        request.headers.get(SIGNATURE_HEADER),
        raw,
      );
      if (!valid) return new Response("Bad signature", { status: 401 });

      try {
        const result = await handle(ctx, JSON.parse(raw || "{}"));
        return Response.json(result ?? { ok: true });
      } catch {
        // No details: they could include ids or data
        return new Response("Bad request", { status: 400 });
      }
    }),
  });
}

signedRoute("/n8n/events/claim", (ctx, body) =>
  ctx.runMutation(internal.notifications.claim, {
    eventId: body.eventId as Id<"automationEvents">,
  }),
);

signedRoute("/n8n/events/result", async (ctx, body) => {
  await ctx.runMutation(internal.notifications.recordResult, {
    eventId: body.eventId as Id<"automationEvents">,
    status: body.status as "sent" | "failed",
    error: typeof body.error === "string" ? body.error : undefined,
  });
});

signedRoute("/n8n/reminders/due", async (ctx) => ({
  eventIds: await ctx.runMutation(internal.notifications.dueReminders),
}));

export default http;
