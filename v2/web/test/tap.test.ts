import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { applications, companies, db, jobs, users, type Application } from "@cvbot/db";
import { getTap } from "../lib/queries.ts";
import { config } from "../proxy.ts";

vi.mock("../auth.ts", () => ({ auth: () => {} })); // proxy.ts's only import; Auth.js itself doesn't load under vitest

// Next compiles the matcher with path-to-regexp; this pattern is one regex group, so RegExp reads it the same way.
const guarded = (path: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(path));

describe("/tap/[token] (R37)", () => {
  it("is outside the sign-in redirect; other pages stay behind it", () => {
    expect(guarded("/tap/abc")).toBe(false);
    expect(guarded("/feed")).toBe(true);
    expect(guarded("/tapestry")).toBe(true);
  });

  it("getTap returns only company and title, for a pending unexpired token", async () => {
    const [u] = await db().insert(users).values({ email: "tap@x.io" }).returning();
    const [co] = await db().insert(companies).values({ name: "Stripe", atsKind: "greenhouse", boardSlug: "stripe" }).returning();
    let n = 0;
    const mk = async (patch: Partial<Application>) => {
      const [j] = await db().insert(jobs).values({ companyId: co.id, externalId: `e${++n}`, title: "Backend Engineer", url: `https://boards.greenhouse.io/stripe/jobs/${n}` }).returning();
      const tapToken = randomBytes(32).toString("base64url");
      await db().insert(applications).values({ userId: u.id, jobId: j.id, status: "needs_tap", tapToken, tapExpiresAt: new Date(Date.now() + 3600_000), ...patch });
      return tapToken;
    };
    expect(await getTap(await mk({}))).toEqual({ company: "Stripe", title: "Backend Engineer" });
    expect(await getTap(await mk({ tapExpiresAt: new Date(Date.now() - 1000) }))).toBeNull();
    expect(await getTap(await mk({ status: "submitted" }))).toBeNull();
    expect(await getTap(randomBytes(32).toString("base64url"))).toBeNull();
    expect(await getTap("x' or 1=1 --")).toBeNull();
  });
});
