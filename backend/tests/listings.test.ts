/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

const sara = { subject: "user_sara", email: "sara@example.com", name: "Sara Meyer" };
const karim = { subject: "user_karim", email: "karim@example.com", name: "Karim Benali" };
const root = { subject: "user_root", email: "root@example.com", name: "Root Admin" };

const drill = {
  name: "Cordless drill",
  category: "power_tools",
  condition: "good",
  description: "18V, two batteries",
} as const;

async function setup() {
  const t = convexTest(schema, modules);
  const asSara = t.withIdentity(sara);
  const asKarim = t.withIdentity(karim);
  const asRoot = t.withIdentity(root);
  await asSara.mutation(api.users.store);
  await asKarim.mutation(api.users.store);
  await asRoot.mutation(api.users.store);
  await t.mutation(internal.users.setRole, { email: root.email, role: "admin" });
  return { t, asSara, asKarim, asRoot };
}

type Setup = Awaited<ReturnType<typeof setup>>;

async function storePhoto(t: Setup["t"], type: string, bytes = 10) {
  return await t.run((ctx) =>
    ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })),
  );
}

// A Blob can't be returned from t.run, so report only whether the file exists
async function fileExists(t: Setup["t"], id: Id<"_storage">) {
  return await t.run(async (ctx) => (await ctx.storage.get(id)) !== null);
}

// A loan row, as the requests slice will create them
async function addLoan(
  t: Setup["t"],
  toolId: Id<"tools">,
  status: "pending" | "approved",
  endDate = "2026-12-18",
) {
  return await t.run(async (ctx) => {
    const borrower = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", karim.subject))
      .unique();
    return await ctx.db.insert("loans", {
      toolId,
      borrowerId: borrower!._id,
      startDate: "2026-12-15",
      endDate,
      status,
    });
  });
}

describe("tools.create", () => {
  test("a member lists a tool and becomes its owner", async () => {
    const { t, asSara } = await setup();

    const id = await asSara.mutation(api.tools.create, drill);

    const stored = await t.run(async (ctx) => {
      const tool = await ctx.db.get(id);
      const owner = await ctx.db.get(tool!.ownerId);
      return { tool, ownerEmail: owner!.email };
    });
    expect(stored.ownerEmail).toBe(sara.email);
    expect(stored.tool).toMatchObject({ name: "Cordless drill", status: "active" });
  });

  test("the owner can't be chosen by the caller", async () => {
    const { asSara, asKarim } = await setup();
    const karimsId = await asKarim.query(api.users.me).then((m) => m!._id);

    // ownerId is not an accepted argument, so Convex rejects it
    await expect(
      asSara.mutation(api.tools.create, { ...drill, ownerId: karimsId } as never),
    ).rejects.toThrow();
  });

  test("an admin is refused", async () => {
    const { asRoot } = await setup();
    await expect(asRoot.mutation(api.tools.create, drill)).rejects.toThrow(
      "Admins can't use member features",
    );
  });

  test("a signed-out caller is refused", async () => {
    const { t } = await setup();
    await expect(t.mutation(api.tools.create, drill)).rejects.toThrow("signed in");
  });

  test("an empty or oversized name is refused", async () => {
    const { asSara } = await setup();
    await expect(
      asSara.mutation(api.tools.create, { ...drill, name: "   " }),
    ).rejects.toThrow("Give the tool a name");
    await expect(
      asSara.mutation(api.tools.create, { ...drill, name: "x".repeat(81) }),
    ).rejects.toThrow("at most 80");
  });

  test("an oversized description is refused", async () => {
    const { asSara } = await setup();
    await expect(
      asSara.mutation(api.tools.create, { ...drill, description: "x".repeat(501) }),
    ).rejects.toThrow("at most 500");
  });

  test("a JPG or PNG photo is accepted", async () => {
    const { t, asSara } = await setup();
    const photoId = await storePhoto(t, "image/png");

    const id = await asSara.mutation(api.tools.create, { ...drill, photoId });

    const list = await asSara.query(api.tools.listMine);
    expect(list.find((x) => x._id === id)?.photoUrl).toEqual(expect.any(String));
  });

  test("other file types and files over 5 MB are refused", async () => {
    const { t, asSara } = await setup();
    const pdf = await storePhoto(t, "application/pdf");
    const huge = await storePhoto(t, "image/jpeg", 5 * 1024 * 1024 + 1);

    await expect(
      asSara.mutation(api.tools.create, { ...drill, photoId: pdf }),
    ).rejects.toThrow("JPG or PNG");
    await expect(
      asSara.mutation(api.tools.create, { ...drill, photoId: huge }),
    ).rejects.toThrow("5 MB");
  });
});

describe("tools.generateUploadUrl", () => {
  test("members get a URL; admins and signed-out callers don't", async () => {
    const { t, asSara, asRoot } = await setup();

    await expect(asSara.mutation(api.tools.generateUploadUrl)).resolves.toEqual(
      expect.any(String),
    );
    await expect(asRoot.mutation(api.tools.generateUploadUrl)).rejects.toThrow(
      "Admins can't use member features",
    );
    await expect(t.mutation(api.tools.generateUploadUrl)).rejects.toThrow("signed in");
  });
});

describe("tools.update", () => {
  test("the owner can edit their tool", async () => {
    const { asSara } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await asSara.mutation(api.tools.update, {
      toolId: id,
      name: "  Hammer drill ",
      category: "hand_tools",
      condition: "fair",
      description: "",
    });

    expect(await asSara.query(api.tools.getMine, { toolId: id })).toMatchObject({
      name: "Hammer drill",
      category: "hand_tools",
      condition: "fair",
      description: "",
    });
  });

  test("another member can't edit it, and gets the same error as a missing tool", async () => {
    const { asSara, asKarim } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await expect(
      asKarim.mutation(api.tools.update, { toolId: id, ...drill, name: "Mine now" }),
    ).rejects.toThrow("Tool not found");
    expect((await asSara.query(api.tools.getMine, { toolId: id }))?.name).toBe(
      "Cordless drill",
    );
  });

  test("an admin is refused", async () => {
    const { asSara, asRoot } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await expect(
      asRoot.mutation(api.tools.update, { toolId: id, ...drill }),
    ).rejects.toThrow("Admins can't use member features");
  });

  test("replacing or removing the photo deletes the old file", async () => {
    const { t, asSara } = await setup();
    const first = await storePhoto(t, "image/png");
    const second = await storePhoto(t, "image/jpeg");
    const id = await asSara.mutation(api.tools.create, { ...drill, photoId: first });

    await asSara.mutation(api.tools.update, { toolId: id, ...drill, photo: second });
    expect(await fileExists(t, first)).toBe(false);
    expect(await fileExists(t, second)).toBe(true);

    await asSara.mutation(api.tools.update, { toolId: id, ...drill, photo: null });
    expect(await fileExists(t, second)).toBe(false);
    expect((await asSara.query(api.tools.getMine, { toolId: id }))?.photoUrl).toBeNull();
  });

  test("leaving the photo out keeps it", async () => {
    const { t, asSara } = await setup();
    const photoId = await storePhoto(t, "image/png");
    const id = await asSara.mutation(api.tools.create, { ...drill, photoId });

    await asSara.mutation(api.tools.update, { toolId: id, ...drill });

    expect((await asSara.query(api.tools.getMine, { toolId: id }))?.photoUrl).toEqual(
      expect.any(String),
    );
  });
});

describe("tools.remove", () => {
  test("the owner removes a tool; it leaves every list but keeps its row", async () => {
    const { t, asSara } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await asSara.mutation(api.tools.remove, { toolId: id });

    expect(await asSara.query(api.tools.listMine)).toHaveLength(0);
    expect(await t.query(api.tools.listPublic)).toHaveLength(0);
    const row = await t.run((ctx) => ctx.db.get(id));
    expect(row).toMatchObject({ status: "removed" });
    expect(row?.removedAt).toEqual(expect.any(Number));
  });

  test("another member can't remove it", async () => {
    const { asSara, asKarim } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await expect(asKarim.mutation(api.tools.remove, { toolId: id })).rejects.toThrow(
      "Tool not found",
    );
    expect(await asSara.query(api.tools.listMine)).toHaveLength(1);
  });

  test("an admin is refused", async () => {
    const { asSara, asRoot } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await expect(asRoot.mutation(api.tools.remove, { toolId: id })).rejects.toThrow(
      "Admins can't use member features",
    );
  });

  test("can't be removed while on loan", async () => {
    const { t, asSara } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);
    await addLoan(t, id, "approved");

    await expect(asSara.mutation(api.tools.remove, { toolId: id })).rejects.toThrow(
      "Can't delete while on loan",
    );
    expect(await asSara.query(api.tools.listMine)).toHaveLength(1);
  });

  test("pending requests are declined when the tool is removed", async () => {
    const { t, asSara } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);
    const loanId = await addLoan(t, id, "pending");

    await asSara.mutation(api.tools.remove, { toolId: id });

    expect(await t.run((ctx) => ctx.db.get(loanId))).toMatchObject({ status: "declined" });
  });

  test("a removed tool can't be edited or removed again", async () => {
    const { asSara } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);
    await asSara.mutation(api.tools.remove, { toolId: id });

    await expect(
      asSara.mutation(api.tools.update, { toolId: id, ...drill }),
    ).rejects.toThrow("Tool not found");
    await expect(asSara.mutation(api.tools.remove, { toolId: id })).rejects.toThrow(
      "Tool not found",
    );
  });
});

describe("tools.listMine and getMine", () => {
  test("members only see their own tools, with the loan end date", async () => {
    const { t, asSara, asKarim } = await setup();
    const saras = await asSara.mutation(api.tools.create, drill);
    await asKarim.mutation(api.tools.create, { ...drill, name: "Karim's saw" });
    await addLoan(t, saras, "approved", "2026-12-18");

    const list = await asSara.query(api.tools.listMine);

    expect(list.map((x) => x.name)).toEqual(["Cordless drill"]);
    expect(list[0].onLoanUntil).toBe("2026-12-18");
  });

  test("getMine returns null for someone else's tool", async () => {
    const { asSara, asKarim } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    expect(await asKarim.query(api.tools.getMine, { toolId: id })).toBeNull();
  });

  test("both are refused for admins and signed-out callers", async () => {
    const { t, asSara, asRoot } = await setup();
    const id = await asSara.mutation(api.tools.create, drill);

    await expect(asRoot.query(api.tools.listMine)).rejects.toThrow(
      "Admins can't use member features",
    );
    await expect(t.query(api.tools.listMine)).rejects.toThrow("signed in");
    await expect(asRoot.query(api.tools.getMine, { toolId: id })).rejects.toThrow(
      "Admins can't use member features",
    );
  });
});
