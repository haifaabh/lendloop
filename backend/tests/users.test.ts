/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { requireAdmin } from "../convex/lib/auth";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

const alice = { subject: "user_alice", email: "alice@example.com" };

describe("users", () => {
  test("signed-out callers get nothing and cannot create a record", async () => {
    const t = convexTest(schema, modules);

    expect(await t.query(api.users.me)).toBeNull();
    await expect(t.mutation(api.users.store)).rejects.toThrow("signed in");
  });

  test("a new user starts as a plain user, stored once under their Clerk id", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity(alice);

    const first = await asAlice.mutation(api.users.store);
    const second = await asAlice.mutation(api.users.store);

    expect(second).toBe(first);
    expect(await asAlice.query(api.users.me)).toMatchObject({
      role: "user",
      trustedLender: false,
    });

    const rows = await t.run((ctx) => ctx.db.query("users").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ clerkId: alice.subject, email: alice.email });
  });

  test("a sign-in without an email is refused", async () => {
    const t = convexTest(schema, modules);
    const noEmail = t.withIdentity({ subject: "user_bob" });

    await expect(noEmail.mutation(api.users.store)).rejects.toThrow("no email");
  });

  test("a new email on sign-in updates the record but never the role", async () => {
    const t = convexTest(schema, modules);
    await t.withIdentity(alice).mutation(api.users.store);
    await t.mutation(internal.users.setRole, {
      email: alice.email,
      role: "admin",
    });

    const changed = t.withIdentity({ ...alice, email: "new@example.com" });
    await changed.mutation(api.users.store);

    const [row] = await t.run((ctx) => ctx.db.query("users").collect());
    expect(row).toMatchObject({ email: "new@example.com", role: "admin" });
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

  test("promoting an unknown email fails", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(internal.users.setRole, {
        email: "nobody@example.com",
        role: "admin",
      }),
    ).rejects.toThrow("No user with that email");
  });
});
