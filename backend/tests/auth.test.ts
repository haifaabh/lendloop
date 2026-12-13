/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { requireMember } from "../convex/lib/auth";
import { publicName } from "../convex/lib/names";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

const sara = { subject: "user_sara", email: "sara@example.com", name: "Sara Meyer" };

describe("members and admins are separate", () => {
  test("a member passes the member check", async () => {
    const t = convexTest(schema, modules);
    const asSara = t.withIdentity(sara);
    await asSara.mutation(api.users.store);

    await expect(asSara.run((ctx) => requireMember(ctx))).resolves.toMatchObject({
      role: "user",
    });
  });

  test("an admin is refused member features", async () => {
    const t = convexTest(schema, modules);
    const asSara = t.withIdentity(sara);
    await asSara.mutation(api.users.store);
    await t.mutation(internal.users.setRole, { email: sara.email, role: "admin" });

    await expect(asSara.run((ctx) => requireMember(ctx))).rejects.toThrow(
      "Admins can't use member features",
    );
  });

  test("signed-out callers are refused", async () => {
    const t = convexTest(schema, modules);

    await expect(t.run((ctx) => requireMember(ctx))).rejects.toThrow("signed in");
  });
});

describe("display names", () => {
  test("members are shown as first name and last initial", async () => {
    const t = convexTest(schema, modules);
    const asSara = t.withIdentity(sara);
    await asSara.mutation(api.users.store);

    expect(await asSara.query(api.users.me)).toMatchObject({ displayName: "Sara M." });
  });

  test("falls back gracefully when the name is short or missing", () => {
    expect(publicName({ name: "Madonna", email: "m@example.com" })).toBe("Madonna");
    expect(publicName({ email: "karim@example.com" })).toBe("karim");
    expect(publicName({ name: " Ana  Maria  Lopez ", email: "a@example.com" })).toBe("Ana L.");
  });

  test("the full name and email are never returned by me", async () => {
    const t = convexTest(schema, modules);
    const asSara = t.withIdentity(sara);
    await asSara.mutation(api.users.store);

    const me = await asSara.query(api.users.me);

    expect(JSON.stringify(me)).not.toContain("Meyer");
    expect(JSON.stringify(me)).not.toContain("sara@example.com");
  });
});
