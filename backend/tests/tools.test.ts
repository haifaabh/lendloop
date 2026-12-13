/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

async function seed(t: ReturnType<typeof convexTest>) {
  return await t.run(async (ctx) => {
    const ownerId = await ctx.db.insert("users", {
      clerkId: "user_owner",
      email: "owner@example.com",
      name: "Karim Benali",
      role: "user",
      trustedLender: true,
    });
    const tool = (name: string, status: "active" | "removed") =>
      ctx.db.insert("tools", {
        ownerId,
        name,
        category: "power_tools",
        condition: "good",
        description: "Secret details for signed-in members",
        status,
      });
    await tool("Cordless drill", "active");
    await tool("Old chainsaw", "removed");
  });
}

describe("tools.listPublic", () => {
  test("works signed out and shows only photo, name and category", async () => {
    const t = convexTest(schema, modules);
    await seed(t);

    const list = await t.query(api.tools.listPublic);

    expect(list).toHaveLength(1);
    expect(Object.keys(list[0]).sort()).toEqual(
      ["_id", "category", "name", "photoUrl"].sort(),
    );
    expect(list[0]).toMatchObject({
      name: "Cordless drill",
      category: "power_tools",
      photoUrl: null,
    });
  });

  test("never includes removed tools", async () => {
    const t = convexTest(schema, modules);
    await seed(t);

    const names = (await t.query(api.tools.listPublic)).map((x) => x.name);

    expect(names).not.toContain("Old chainsaw");
  });
});
