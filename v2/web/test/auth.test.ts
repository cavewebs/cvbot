import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db, users } from "@cvbot/db";
import { bypassEnabled, e2eAuthorize, isAllowed, providers } from "../lib/auth-rules.ts";

describe("isAllowed", () => {
  it("matches case-insensitively and trims", () => {
    const list = " Jane@Example.com ,bob@x.io,, ";
    expect(isAllowed("jane@example.COM", list)).toBe(true);
    expect(isAllowed("  bob@x.io ", list)).toBe(true);
    expect(isAllowed("eve@x.io", list)).toBe(false);
    expect(isAllowed("", list)).toBe(false);
  });

  it("an empty list allows nobody", () => {
    for (const list of ["", " ", " , ,"]) {
      expect(isAllowed("jane@example.com", list)).toBe(false);
      expect(isAllowed("", list)).toBe(false);
    }
  });

  it("reads ALLOWED_EMAILS by default", () => {
    const before = process.env.ALLOWED_EMAILS;
    try {
      process.env.ALLOWED_EMAILS = "a@x.io";
      expect(isAllowed("A@x.io")).toBe(true);
      delete process.env.ALLOWED_EMAILS;
      expect(isAllowed("a@x.io")).toBe(false);
    } finally {
      if (before === undefined) delete process.env.ALLOWED_EMAILS;
      else process.env.ALLOWED_EMAILS = before;
    }
  });
});

describe("e2e sign-in bypass (R4)", () => {
  // Auth.js merges a provider's options over its defaults, so a custom id lives in options.
  const ids = (env: Parameters<typeof providers>[0]) =>
    providers(env).map((p) => (p as { options?: { id?: string } }).options?.id ?? p.id);

  it("is registered only when NODE_ENV is test and E2E_AUTH_BYPASS is 1", () => {
    expect(bypassEnabled({ NODE_ENV: "test", E2E_AUTH_BYPASS: "1" })).toBe(true);
    expect(ids({ NODE_ENV: "test", E2E_AUTH_BYPASS: "1" })).toContain("e2e");
  });

  it("is absent in production, development, or without the exact flag", () => {
    const wrong = [
      { NODE_ENV: "production", E2E_AUTH_BYPASS: "1" },
      { BUILD_ENV: "production", NODE_ENV: "test", E2E_AUTH_BYPASS: "1" }, // a production build, whatever the runtime env
      { NODE_ENV: "development", E2E_AUTH_BYPASS: "1" },
      { NODE_ENV: undefined, E2E_AUTH_BYPASS: "1" },
      { NODE_ENV: "test", E2E_AUTH_BYPASS: undefined },
      { NODE_ENV: "test", E2E_AUTH_BYPASS: "true" },
      { NODE_ENV: "test", E2E_AUTH_BYPASS: "0" },
    ];
    for (const env of wrong) {
      expect(bypassEnabled(env)).toBe(false);
      expect(ids(env)).toEqual(["resend"]);
    }
  });

  it("still goes through isAllowed, and creates the user once", async () => {
    process.env.ALLOWED_EMAILS = "e2e@example.test";
    try {
      expect(await e2eAuthorize({ email: "stranger@example.test" })).toBeNull();
      expect(await db().select().from(users)).toHaveLength(0);
      const a = await e2eAuthorize({ email: " E2E@example.test " });
      const b = await e2eAuthorize({ email: "e2e@example.test" });
      expect(a?.id).toBeTruthy();
      expect(b?.id).toBe(a?.id);
      expect((await db().select().from(users).where(eq(users.email, "e2e@example.test")))).toHaveLength(1);
    } finally {
      delete process.env.ALLOWED_EMAILS;
    }
  });
});
