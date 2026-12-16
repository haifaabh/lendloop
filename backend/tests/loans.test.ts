/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { addDays, loanPhase, today } from "../convex/lib/availability";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

const sara = { subject: "user_sara", email: "sara@example.com", name: "Sara Meyer" };
const karim = { subject: "user_karim", email: "karim@example.com", name: "Karim Benali" };
const lena = { subject: "user_lena", email: "lena@example.com", name: "Lena Fischer" };
const root = { subject: "user_root", email: "root@example.com", name: "Root Admin" };

const day = (n: number) => addDays(today(), n);

// Karim owns a drill. Sara and Lena can ask to borrow it.
async function setup() {
  const t = convexTest(schema, modules);
  const asSara = t.withIdentity(sara);
  const asKarim = t.withIdentity(karim);
  const asLena = t.withIdentity(lena);
  const asRoot = t.withIdentity(root);
  for (const as of [asSara, asKarim, asLena, asRoot]) await as.mutation(api.users.store);
  await t.mutation(internal.users.setRole, { email: root.email, role: "admin" });

  const drill = await asKarim.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power_tools",
    condition: "good",
  });
  return { t, asSara, asKarim, asLena, asRoot, drill };
}

type Setup = Awaited<ReturnType<typeof setup>>;

const ask = (s: Setup, as: "asSara" | "asLena" = "asSara", from = 2, to = 5) =>
  s[as].mutation(api.loans.request, {
    toolId: s.drill,
    startDate: day(from),
    endDate: day(to),
  });

const statusOf = (t: Setup["t"], id: Id<"loans">) =>
  t.run(async (ctx) => (await ctx.db.get(id))!.status);

describe("loans.request", () => {
  test("a member asks to borrow a neighbour's tool", async () => {
    const s = await setup();

    const id = await ask(s);

    expect(await statusOf(s.t, id)).toBe("pending");
    const row = await s.t.run((ctx) => ctx.db.get(id));
    const borrower = await s.t.run((ctx) => ctx.db.get(row!.borrowerId));
    expect(borrower!.email).toBe(sara.email); // the caller, never a chosen id
  });

  test("the request is written to the audit log", async () => {
    const s = await setup();
    const id = await ask(s);

    const logs = await s.t.run((ctx) => ctx.db.query("auditLogs").collect());

    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ action: "loan_requested", entityId: id });
  });

  test("you can't borrow your own tool", async () => {
    const s = await setup();
    await expect(
      s.asKarim.mutation(api.loans.request, { toolId: s.drill, startDate: day(1), endDate: day(2) }),
    ).rejects.toThrow("your own tool");
  });

  test("bad dates are refused", async () => {
    const s = await setup();
    const tryDates = (startDate: string, endDate: string) =>
      s.asSara.mutation(api.loans.request, { toolId: s.drill, startDate, endDate });

    await expect(tryDates("2026-13-40", day(3))).rejects.toThrow("valid dates");
    await expect(tryDates("tomorrow", day(3))).rejects.toThrow("valid dates");
    await expect(tryDates(day(-1), day(3))).rejects.toThrow("in the past");
    await expect(tryDates(day(5), day(3))).rejects.toThrow("on or after");
    await expect(tryDates(day(1), day(40))).rejects.toThrow("at most 30");
  });

  test("a one-day loan (same start and end) is fine", async () => {
    const s = await setup();
    await expect(ask(s, "asSara", 3, 3)).resolves.toBeTruthy();
  });

  test("dates already booked by an approved loan are refused", async () => {
    const s = await setup();
    const first = await ask(s, "asSara", 2, 5);
    await s.asKarim.mutation(api.loans.approve, { loanId: first });

    await expect(ask(s, "asLena", 4, 7)).rejects.toThrow("already booked");
    await expect(ask(s, "asLena", 6, 8)).resolves.toBeTruthy();
  });

  test("pending requests don't block other people", async () => {
    const s = await setup();
    await ask(s, "asSara", 2, 5);
    await expect(ask(s, "asLena", 2, 5)).resolves.toBeTruthy();
  });

  test("asking twice for overlapping dates is refused", async () => {
    const s = await setup();
    await ask(s, "asSara", 2, 5);
    await expect(ask(s, "asSara", 4, 8)).rejects.toThrow("already asked");
  });

  test("too many open requests are refused", async () => {
    const s = await setup();
    for (let i = 0; i < 10; i++) await ask(s, "asSara", i * 2, i * 2);
    await expect(ask(s, "asSara", 30, 30)).rejects.toThrow("too many open requests");
  });

  test("a removed tool can't be requested", async () => {
    const s = await setup();
    await s.asKarim.mutation(api.tools.remove, { toolId: s.drill });
    await expect(ask(s)).rejects.toThrow("isn't available");
  });

  test("admins and signed-out callers are refused", async () => {
    const s = await setup();
    const args = { toolId: s.drill, startDate: day(1), endDate: day(2) };
    await expect(s.asRoot.mutation(api.loans.request, args)).rejects.toThrow(
      "Admins can't use member features",
    );
    await expect(s.t.mutation(api.loans.request, args)).rejects.toThrow("signed in");
  });
});

describe("loans.cancel", () => {
  test("the borrower cancels a waiting request", async () => {
    const s = await setup();
    const id = await ask(s);
    await s.asSara.mutation(api.loans.cancel, { loanId: id });
    expect(await statusOf(s.t, id)).toBe("cancelled");
  });

  test("nobody else can cancel it, not even the lender", async () => {
    const s = await setup();
    const id = await ask(s);
    await expect(s.asLena.mutation(api.loans.cancel, { loanId: id })).rejects.toThrow("not found");
    await expect(s.asKarim.mutation(api.loans.cancel, { loanId: id })).rejects.toThrow("not found");
    expect(await statusOf(s.t, id)).toBe("pending");
  });

  test("an answered request can't be cancelled", async () => {
    const s = await setup();
    const id = await ask(s);
    await s.asKarim.mutation(api.loans.approve, { loanId: id });
    await expect(s.asSara.mutation(api.loans.cancel, { loanId: id })).rejects.toThrow(
      "still waiting",
    );
  });

  test("an admin is refused", async () => {
    const s = await setup();
    const id = await ask(s);
    await expect(s.asRoot.mutation(api.loans.cancel, { loanId: id })).rejects.toThrow(
      "Admins can't use member features",
    );
  });
});

describe("approve and decline", () => {
  test("the lender approves", async () => {
    const s = await setup();
    const id = await ask(s);

    await s.asKarim.mutation(api.loans.approve, { loanId: id });

    expect(await statusOf(s.t, id)).toBe("approved");
    const row = await s.t.run((ctx) => ctx.db.get(id));
    expect(row!.approvedAt).toEqual(expect.any(Number));
  });

  test("the lender declines", async () => {
    const s = await setup();
    const id = await ask(s);
    await s.asKarim.mutation(api.loans.decline, { loanId: id });
    expect(await statusOf(s.t, id)).toBe("declined");
  });

  test("the borrower and other members can't approve or decline", async () => {
    const s = await setup();
    const id = await ask(s);

    for (const as of [s.asSara, s.asLena]) {
      await expect(as.mutation(api.loans.approve, { loanId: id })).rejects.toThrow("not found");
      await expect(as.mutation(api.loans.decline, { loanId: id })).rejects.toThrow("not found");
    }
    expect(await statusOf(s.t, id)).toBe("pending");
  });

  test("admins are refused", async () => {
    const s = await setup();
    const id = await ask(s);
    await expect(s.asRoot.mutation(api.loans.approve, { loanId: id })).rejects.toThrow(
      "Admins can't use member features",
    );
    await expect(s.asRoot.mutation(api.loans.decline, { loanId: id })).rejects.toThrow(
      "Admins can't use member features",
    );
  });

  test("a request can only be answered once", async () => {
    const s = await setup();
    const id = await ask(s);
    await s.asKarim.mutation(api.loans.decline, { loanId: id });

    await expect(s.asKarim.mutation(api.loans.approve, { loanId: id })).rejects.toThrow(
      "already been answered",
    );
    expect(await statusOf(s.t, id)).toBe("declined");
  });

  test("two overlapping requests can't both be approved", async () => {
    const s = await setup();
    const a = await ask(s, "asSara", 2, 5);
    const b = await ask(s, "asLena", 4, 7);

    await s.asKarim.mutation(api.loans.approve, { loanId: a });

    await expect(s.asKarim.mutation(api.loans.approve, { loanId: b })).rejects.toThrow(
      "no longer free",
    );
    expect(await statusOf(s.t, b)).toBe("pending");
  });

  test("a removed tool's request can't be approved", async () => {
    const s = await setup();
    const id = await ask(s);
    // Remove while keeping the request pending, as old data might be
    await s.t.run((ctx) => ctx.db.patch(s.drill, { status: "removed" }));

    await expect(s.asKarim.mutation(api.loans.approve, { loanId: id })).rejects.toThrow(
      "removed",
    );
  });

  test("approvals and declines are audited", async () => {
    const s = await setup();
    const a = await ask(s, "asSara", 2, 3);
    const b = await ask(s, "asLena", 6, 7);
    await s.asKarim.mutation(api.loans.approve, { loanId: a });
    await s.asKarim.mutation(api.loans.decline, { loanId: b });

    const actions = (await s.t.run((ctx) => ctx.db.query("auditLogs").collect())).map(
      (l) => l.action,
    );

    expect(actions).toEqual(
      expect.arrayContaining(["loan_approved", "loan_declined", "loan_requested"]),
    );
  });
});

describe("loans.markReturned", () => {
  test("the lender marks an approved loan returned, and the dates free up", async () => {
    const s = await setup();
    const id = await ask(s, "asSara", 0, 3);
    await s.asKarim.mutation(api.loans.approve, { loanId: id });

    await s.asKarim.mutation(api.loans.markReturned, { loanId: id });

    expect(await statusOf(s.t, id)).toBe("returned");
    await expect(ask(s, "asLena", 1, 2)).resolves.toBeTruthy();
  });

  test("the borrower, other members and admins can't", async () => {
    const s = await setup();
    const id = await ask(s, "asSara", 0, 3);
    await s.asKarim.mutation(api.loans.approve, { loanId: id });

    await expect(s.asSara.mutation(api.loans.markReturned, { loanId: id })).rejects.toThrow(
      "not found",
    );
    await expect(s.asLena.mutation(api.loans.markReturned, { loanId: id })).rejects.toThrow(
      "not found",
    );
    await expect(s.asRoot.mutation(api.loans.markReturned, { loanId: id })).rejects.toThrow(
      "Admins can't use member features",
    );
    expect(await statusOf(s.t, id)).toBe("approved");
  });

  test("a loan that was never approved can't be marked returned", async () => {
    const s = await setup();
    const id = await ask(s);
    await expect(s.asKarim.mutation(api.loans.markReturned, { loanId: id })).rejects.toThrow(
      "can be marked returned",
    );
  });
});

describe("views", () => {
  test("myRequests lists only my own requests with the lender's short name", async () => {
    const s = await setup();
    await ask(s, "asSara");
    await ask(s, "asLena", 8, 9);

    const result = await s.asSara.query(api.loans.myRequests);

    expect(result.requests).toHaveLength(1);
    expect(result.requests[0]).toMatchObject({
      toolName: "Cordless drill",
      ownerName: "Karim B.",
      phase: "pending",
    });
    const json = JSON.stringify(result);
    expect(json).not.toContain("Benali");
    expect(json).not.toContain("karim@example.com");
  });

  test("incoming shows requests on my tools with the borrower's short name", async () => {
    const s = await setup();
    await ask(s, "asSara");

    const result = await s.asKarim.query(api.loans.incoming);

    expect(result.requests).toHaveLength(1);
    expect(result.requests[0]).toMatchObject({ borrowerName: "Sara M.", toolName: "Cordless drill" });
    const json = JSON.stringify(result);
    expect(json).not.toContain("Meyer");
    expect(json).not.toContain("sara@example.com");
  });

  test("incoming is empty for people who own nothing, so no one sees other people's requests", async () => {
    const s = await setup();
    await ask(s);

    const result = await s.asLena.query(api.loans.incoming);

    expect(result.requests).toEqual([]);
    expect(result.out).toEqual([]);
    expect(await s.asLena.query(api.loans.incomingCount)).toBe(0);
  });

  test("incomingCount counts waiting requests only", async () => {
    const s = await setup();
    const a = await ask(s, "asSara", 2, 3);
    await ask(s, "asLena", 6, 7);
    expect(await s.asKarim.query(api.loans.incomingCount)).toBe(2);

    await s.asKarim.mutation(api.loans.approve, { loanId: a });

    expect(await s.asKarim.query(api.loans.incomingCount)).toBe(1);
  });

  test("incoming lists loans that are out, with days overdue", async () => {
    const s = await setup();
    const id = await ask(s, "asSara", 0, 3);
    await s.asKarim.mutation(api.loans.approve, { loanId: id });
    // Make it overdue by moving its dates into the past
    await s.t.run((ctx) => ctx.db.patch(id, { startDate: day(-8), endDate: day(-2) }));

    const { out } = await s.asKarim.query(api.loans.incoming);

    expect(out[0]).toMatchObject({ phase: "overdue", daysOverdue: 2, borrowerName: "Sara M." });
  });

  test("admins and signed-out callers are refused", async () => {
    const s = await setup();
    for (const fn of [api.loans.myRequests, api.loans.incoming, api.loans.incomingCount]) {
      await expect(s.asRoot.query(fn)).rejects.toThrow("Admins can't use member features");
      await expect(s.t.query(fn)).rejects.toThrow("signed in");
    }
  });
});

describe("loanPhase", () => {
  test("works out what a loan means today", () => {
    const now = "2026-12-14";
    const phase = (status: string, startDate: string, endDate: string) =>
      loanPhase({ status, startDate, endDate }, now);

    expect(phase("pending", "2026-12-20", "2026-12-23")).toBe("pending");
    expect(phase("approved", "2026-12-20", "2026-12-23")).toBe("approved");
    expect(phase("approved", "2026-12-12", "2026-12-18")).toBe("on_loan");
    expect(phase("approved", "2026-12-14", "2026-12-14")).toBe("on_loan");
    expect(phase("approved", "2026-12-08", "2026-12-13")).toBe("overdue");
    expect(phase("returned", "2026-12-08", "2026-12-13")).toBe("returned");
  });
});
