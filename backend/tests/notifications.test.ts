/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { addDays, today } from "../convex/lib/availability";
import { sign, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "../convex/lib/signing";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");
const SECRET = "test-secret";

const sara = { subject: "user_sara", email: "sara@example.com", name: "Sara Meyer" };
const karim = { subject: "user_karim", email: "karim@example.com", name: "Karim Benali" };

beforeEach(() => {
  vi.stubEnv("N8N_WEBHOOK_SECRET", SECRET);
  // Empty: nothing is scheduled unless a test asks for it
  vi.stubEnv("N8N_WEBHOOK_URL", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

// Sara asks to borrow Karim's drill.
async function setup() {
  const t = convexTest(schema, modules);
  const asSara = t.withIdentity(sara);
  const asKarim = t.withIdentity(karim);
  await asSara.mutation(api.users.store);
  await asKarim.mutation(api.users.store);
  const toolId = await asKarim.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power_tools",
    condition: "good",
  });
  const loanId = await asSara.mutation(api.loans.request, {
    toolId,
    startDate: addDays(today(), 2),
    endDate: addDays(today(), 4),
  });
  return { t, asSara, asKarim, toolId, loanId };
}

type Setup = Awaited<ReturnType<typeof setup>>;

const events = (t: Setup["t"]) => t.run((ctx) => ctx.db.query("automationEvents").collect());

async function post(
  t: Setup["t"],
  path: string,
  body: unknown,
  opts: { secret?: string; age?: number; tamper?: boolean } = {},
) {
  const raw = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000) - (opts.age ?? 0));
  const signature = await sign(opts.secret ?? SECRET, timestamp, raw);
  return await t.fetch(path, {
    method: "POST",
    headers: { [TIMESTAMP_HEADER]: timestamp, [SIGNATURE_HEADER]: signature },
    body: opts.tamper ? raw + " " : raw,
  });
}

describe("events", () => {
  test("a request creates one event for the lender", async () => {
    const { t } = await setup();

    const [event, ...rest] = await events(t);

    expect(rest).toHaveLength(0);
    expect(event).toMatchObject({ eventType: "request_created", status: "pending" });
    const recipient = await t.run((ctx) => ctx.db.get(event.recipientId));
    expect(recipient!.email).toBe(karim.email);
  });

  test("approving creates one for the borrower", async () => {
    const { t, asKarim, loanId } = await setup();

    await asKarim.mutation(api.loans.approve, { loanId });

    const event = (await events(t)).find((e) => e.eventType === "request_status_changed")!;
    const recipient = await t.run((ctx) => ctx.db.get(event.recipientId));
    expect(recipient!.email).toBe(sara.email);
  });

  test("removing a tool tells people with waiting requests", async () => {
    const { t, asKarim, toolId } = await setup();

    await asKarim.mutation(api.tools.remove, { toolId });

    expect((await events(t)).map((e) => e.eventType)).toContain("request_status_changed");
  });
});

describe("signatures", () => {
  const paths = ["/n8n/events/claim", "/n8n/events/result", "/n8n/reminders/due"];

  test("unsigned, wrongly signed, old or altered requests are refused", async () => {
    const { t } = await setup();
    for (const path of paths) {
      expect((await t.fetch(path, { method: "POST", body: "{}" })).status).toBe(401);
      expect((await post(t, path, {}, { secret: "guess" })).status).toBe(401);
      expect((await post(t, path, {}, { age: 600 })).status).toBe(401);
      expect((await post(t, path, {}, { tamper: true })).status).toBe(401);
    }
  });

  test("with no secret configured nothing is accepted", async () => {
    const { t } = await setup();
    vi.stubEnv("N8N_WEBHOOK_SECRET", "");
    expect((await post(t, "/n8n/reminders/due", {})).status).toBe(401);
  });

  test("a signed but nonsense id is a bad request", async () => {
    const { t } = await setup();
    expect((await post(t, "/n8n/events/claim", { eventId: "nope" })).status).toBe(400);
  });
});

describe("claim and result", () => {
  test("only the first claim gets the email", async () => {
    const { t } = await setup();
    const [event] = await events(t);

    const first = await (await post(t, "/n8n/events/claim", { eventId: event._id })).json();
    const second = await (await post(t, "/n8n/events/claim", { eventId: event._id })).json();

    expect(first).toMatchObject({
      send: true,
      to: karim.email,
      subject: "Sara M. wants to borrow your Cordless drill",
    });
    expect(first.text).not.toContain("Meyer");
    expect(first.text).not.toContain(sara.email);
    expect(second).toEqual({ send: false });
  });

  test("a sent result is final, even if a late failure arrives", async () => {
    const { t } = await setup();
    const [event] = await events(t);
    await post(t, "/n8n/events/claim", { eventId: event._id });

    await post(t, "/n8n/events/result", { eventId: event._id, status: "sent" });
    await post(t, "/n8n/events/result", { eventId: event._id, status: "failed" });

    expect((await events(t))[0]).toMatchObject({ status: "sent", attempts: 1 });
  });

  test("after a failure the event can be claimed again", async () => {
    const { t } = await setup();
    const [event] = await events(t);
    await post(t, "/n8n/events/claim", { eventId: event._id });
    await post(t, "/n8n/events/result", { eventId: event._id, status: "failed", error: "SMTP down" });

    const again = await (await post(t, "/n8n/events/claim", { eventId: event._id })).json();

    expect(again.send).toBe(true);
  });

  test("a request that was cancelled meanwhile is not emailed", async () => {
    const { t, asSara, loanId } = await setup();
    await asSara.mutation(api.loans.cancel, { loanId });
    const [event] = await events(t);

    const claim = await (await post(t, "/n8n/events/claim", { eventId: event._id })).json();

    expect(claim).toEqual({ send: false });
  });
});

describe("overdue reminders", () => {
  async function overdue() {
    const s = await setup();
    await s.asKarim.mutation(api.loans.approve, { loanId: s.loanId });
    await s.t.run((ctx) =>
      ctx.db.patch(s.loanId, { startDate: addDays(today(), -8), endDate: addDays(today(), -2) }),
    );
    return s;
  }

  const due = async (t: Setup["t"]) =>
    (await (await post(t, "/n8n/reminders/due", {})).json()).eventIds as string[];

  test("one reminder per loan per day, however often the job runs", async () => {
    const { t } = await overdue();

    const first = await due(t);
    const second = await due(t);

    expect(first).toHaveLength(1);
    expect(second).toEqual(first);
    expect((await events(t)).filter((e) => e.eventType === "overdue_reminder")).toHaveLength(1);
  });

  test("goes to the borrower, and isn't listed again once sent", async () => {
    const { t } = await overdue();
    const [eventId] = await due(t);

    const claim = await (await post(t, "/n8n/events/claim", { eventId })).json();
    await post(t, "/n8n/events/result", { eventId, status: "sent" });

    expect(claim).toMatchObject({ send: true, to: sara.email });
    expect(await due(t)).toEqual([]);
  });

  test("loans that aren't overdue get nothing", async () => {
    const s = await setup();
    await s.asKarim.mutation(api.loans.approve, { loanId: s.loanId });
    expect(await due(s.t)).toEqual([]);
  });
});

describe("delivery to n8n", () => {
  test("sends only a signed event id", async () => {
    const { t } = await setup();
    const [event] = await events(t);
    const fetchMock = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("N8N_WEBHOOK_URL", "https://n8n.example/webhook");

    await t.action(internal.notifications.deliver, { eventId: event._id, attempt: 1 });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(url).toBe("https://n8n.example/webhook");
    expect(JSON.parse(init.body as string)).toEqual({ eventId: event._id });
    expect(headers[SIGNATURE_HEADER]).toBe(
      await sign(SECRET, headers[TIMESTAMP_HEADER], init.body as string),
    );
  });

  test("gives up after the last attempt and records why", async () => {
    const { t } = await setup();
    const [event] = await events(t);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    vi.stubEnv("N8N_WEBHOOK_URL", "https://n8n.example/webhook");

    await t.action(internal.notifications.deliver, { eventId: event._id, attempt: 5 });

    expect((await events(t))[0]).toMatchObject({
      status: "failed",
      lastError: "n8n could not be reached",
    });
  });
});
