/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { requireAdmin } from "../convex/lib/auth";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

const alice = { subject: "alice", name: "Alice", email: "alice@example.com" };

describe("users", () => {
  test("signed-out callers get nothing and cannot create a record", async () => {
    const t = convexTest(schema, modules);

    expect(await t.query(api.users.me)).toBeNull();
    await expect(t.mutation(api.users.store)).rejects.toThrow("signed in");
  });

  test("a new user starts as a plain user, stored only once", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity(alice);

    const first = await asAlice.mutation(api.users.store);
    const second = await asAlice.mutation(api.users.store);

    expect(second).toBe(first);
    expect(await asAlice.query(api.users.me)).toMatchObject({
      role: "user",
      trustedLender: false,
    });
  });

  test("admin checks pass only after promotion, which survives sign-in", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity(alice);
    await asAlice.mutation(api.users.store);

    await expect(asAlice.run((ctx) => requireAdmin(ctx))).rejects.toThrow(
      "Admins only",
    );

    await t.mutation(internal.users.setRole, {
      email: alice.email,
      role: "admin",
    });
    await asAlice.mutation(api.users.store);

    await expect(asAlice.run((ctx) => requireAdmin(ctx))).resolves.toMatchObject(
      { role: "admin" },
    );
  });
});
