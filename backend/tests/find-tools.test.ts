/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { addDays, today } from "../convex/lib/availability";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

const sara = { subject: "user_sara", email: "sara@example.com", name: "Sara Meyer" };
const karim = { subject: "user_karim", email: "karim@example.com", name: "Karim Benali" };
const root = { subject: "user_root", email: "root@example.com", name: "Root Admin" };

async function setup() {
  const t = convexTest(schema, modules);
  const asSara = t.withIdentity(sara);
  const asKarim = t.withIdentity(karim);
  const asRoot = t.withIdentity(root);
  await asSara.mutation(api.users.store);
  await asKarim.mutation(api.users.store);
  await asRoot.mutation(api.users.store);
  await t.mutation(internal.users.setRole, { email: root.email, role: "admin" });

  const drill = await asKarim.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power_tools",
    condition: "good",
    description: "18V, two batteries",
  });
  const trimmer = await asKarim.mutation(api.tools.create, {
    name: "Hedge trimmer",
    category: "garden",
    condition: "fair",
  });
  const mine = await asSara.mutation(api.tools.create, {
    name: "Orbital sander",
    category: "power_tools",
    condition: "good",
  });
  return { t, asSara, asKarim, asRoot, drill, trimmer, mine };
}

type Setup = Awaited<ReturnType<typeof setup>>;

async function addLoan(
  t: Setup["t"],
  toolId: Id<"tools">,
  status: "pending" | "approved" | "returned",
  startOffset: number,
  endOffset: number,
) {
  await t.run(async (ctx) => {
    const sara = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", "user_sara"))
      .unique();
    await ctx.db.insert("loans", {
      toolId,
      borrowerId: sara!._id,
      startDate: addDays(today(), startOffset),
      endDate: addDays(today(), endOffset),
      status,
    });
  });
}

describe("tools.search", () => {
  test("a member sees other members' tools, never their own", async () => {
    const { asSara } = await setup();

    const { tools } = await asSara.query(api.tools.search, {});

    expect(tools.map((x) => x.name).sort()).toEqual(["Cordless drill", "Hedge trimmer"]);
  });

  test("filters by category and by name, ignoring case", async () => {
    const { asSara } = await setup();

    const garden = await asSara.query(api.tools.search, { category: "garden" });
    const byName = await asSara.query(api.tools.search, { text: "  DRILL " });

    expect(garden.tools.map((x) => x.name)).toEqual(["Hedge trimmer"]);
    expect(byName.tools.map((x) => x.name)).toEqual(["Cordless drill"]);
  });

  test("removed tools never appear", async () => {
    const { asSara, asKarim, trimmer } = await setup();
    await asKarim.mutation(api.tools.remove, { toolId: trimmer });

    const { tools } = await asSara.query(api.tools.search, {});

    expect(tools.map((x) => x.name)).toEqual(["Cordless drill"]);
  });

  test("the owner is only a short name, never the full name or email", async () => {
    const { asSara } = await setup();

    const result = await asSara.query(api.tools.search, {});

    expect(result.tools[0].ownerName).toBe("Karim B.");
    const json = JSON.stringify(result);
    expect(json).not.toContain("Benali");
    expect(json).not.toContain("karim@example.com");
    expect(json).not.toContain("ownerId");
  });

  test("shows the Trusted flag", async () => {
    const { t, asSara } = await setup();
    await t.run(async (ctx) => {
      const k = await ctx.db
        .query("users")
        .withIndex("by_clerkId", (q) => q.eq("clerkId", "user_karim"))
        .unique();
      await ctx.db.patch(k!._id, { trustedLender: true });
    });

    const { tools } = await asSara.query(api.tools.search, {});

    expect(tools.every((x) => x.ownerTrusted)).toBe(true);
  });

  test("an admin and a signed-out caller are refused", async () => {
    const { t, asRoot } = await setup();

    await expect(asRoot.query(api.tools.search, {})).rejects.toThrow(
      "Admins can't use member features",
    );
    await expect(t.query(api.tools.search, {})).rejects.toThrow("signed in");
  });
});

describe("availability", () => {
  test("approved loans mark their days as booked", async () => {
    const { t, asSara, drill } = await setup();
    await addLoan(t, drill, "approved", 2, 4);

    const { tools } = await asSara.query(api.tools.search, { text: "drill" });

    expect(tools[0].booked).toEqual([2, 3, 4].map((n) => addDays(today(), n)));
  });

  test("pending and returned loans don't block any day", async () => {
    const { t, asSara, drill } = await setup();
    await addLoan(t, drill, "pending", 1, 3);
    await addLoan(t, drill, "returned", -5, -2);

    const { tools } = await asSara.query(api.tools.search, { text: "drill" });

    expect(tools[0].booked).toEqual([]);
  });

  test("an overdue loan keeps the tool booked today", async () => {
    const { t, asSara, drill } = await setup();
    await addLoan(t, drill, "approved", -10, -3);

    const { tools } = await asSara.query(api.tools.search, { text: "drill" });

    expect(tools[0].booked).toEqual([today()]);
  });

  test("only the next 14 days are reported", async () => {
    const { t, asSara, drill } = await setup();
    await addLoan(t, drill, "approved", 10, 20);

    const { tools } = await asSara.query(api.tools.search, { text: "drill" });

    expect(tools[0].booked).toHaveLength(4); // days 10 to 13
  });
});

describe("tools.get", () => {
  test("returns details for a neighbour's tool", async () => {
    const { asSara, drill } = await setup();

    const result = await asSara.query(api.tools.get, { toolId: drill });

    expect(result?.tool).toMatchObject({
      name: "Cordless drill",
      condition: "good",
      description: "18V, two batteries",
      ownerName: "Karim B.",
      isMine: false,
    });
  });

  test("flags the caller's own tool, so the page can hide the request form", async () => {
    const { asSara, mine } = await setup();

    expect((await asSara.query(api.tools.get, { toolId: mine }))?.tool.isMine).toBe(true);
  });

  test("null for a removed tool", async () => {
    const { asSara, asKarim, drill } = await setup();
    await asKarim.mutation(api.tools.remove, { toolId: drill });

    expect(await asSara.query(api.tools.get, { toolId: drill })).toBeNull();
  });

  test("an admin and a signed-out caller are refused", async () => {
    const { t, asRoot, drill } = await setup();

    await expect(asRoot.query(api.tools.get, { toolId: drill })).rejects.toThrow(
      "Admins can't use member features",
    );
    await expect(t.query(api.tools.get, { toolId: drill })).rejects.toThrow("signed in");
  });
});
