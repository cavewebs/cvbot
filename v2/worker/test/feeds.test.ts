import { describe, expect, it } from "vitest";
import { fetchFeed, parseJobUrl } from "../src/feeds/index.ts";
import type { AtsKind } from "../src/feeds/url.ts";
import { feedFetch, fixture } from "./helpers.ts";
import { stripHtml } from "../src/feeds/html.ts";


describe.each(["greenhouse", "lever", "ashby"] as AtsKind[])("parses %s feed", (kind) => {
  it("returns 3 normalized jobs", async () => {
    const jobs = await fetchFeed(kind, "acme", feedFetch(kind));
    expect(jobs).toHaveLength(3);
    const j = jobs[0];
    expect(j.externalId).toBeTruthy();
    expect(j.title).not.toBe("");
    expect(j.applyUrl).toMatch(/^https:\/\//);
    expect(j.description.length).toBeGreaterThan(50);
    expect(j.description).not.toMatch(/<[a-z/][^>]*>|&lt;|&amp;|&#\d+;/i);
  });
});

it("throws on a failed feed instead of returning empty", async () => {
  const f = (async () => new Response("no", { status: 404 })) as unknown as typeof fetch;
  await expect(fetchFeed("lever", "x", f)).rejects.toThrow(/404/);
});

it("flags remote from location or title", async () => {
  const f = (async () =>
    new Response(JSON.stringify({ jobs: [{ id: 1, title: "Dev", location: { name: "Remote - US" }, content: "x" }] }))) as unknown as typeof fetch;
  expect((await fetchFeed("greenhouse", "a", f))[0].remote).toBe(true);
});

describe("parseJobUrl", () => {
  it.each([
    ["https://job-boards.greenhouse.io/acme/jobs/123", { kind: "greenhouse", slug: "acme", externalId: "123" }],
    ["https://boards.greenhouse.io/acme/jobs/123?gh_src=x", { kind: "greenhouse", slug: "acme", externalId: "123" }],
    ["https://jobs.lever.co/acme/1f2e-aa", { kind: "lever", slug: "acme", externalId: "1f2e-aa" }],
    ["https://jobs.ashbyhq.com/acme/3b9c-uuid", { kind: "ashby", slug: "acme", externalId: "3b9c-uuid" }],
    ["https://linkedin.com/jobs/1", null],
    ["not a url", null],
  ])("%s", (url, want) => expect(parseJobUrl(url)).toEqual(want));
});

it.each([
  ["greenhouse", {}],
  ["greenhouse", { jobs: null }],
  ["ashby", { error: "x" }],
  ["lever", { ok: false }],
] as const)("%s rejects malformed payload %j", async (kind, body) => {
  const f = (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch;
  await expect(fetchFeed(kind, "a", f)).rejects.toThrow(/unexpected payload/);
});

it("lever description includes list sections", async () => {
  const [j] = await fetchFeed("lever", "acme", feedFetch("lever"));
  const first = JSON.parse(fixture("lever"))[0].lists[0];
  expect(j.description).toContain(first.text);
  expect(j.description).toContain("Provide administrative support");
});

it("decodes common entities and survives bad numeric ones", () => {
  expect(stripHtml("&ldquo;a&rdquo; &hellip; caf&eacute; &copy; &trade; &#99999999; &#xD800;")).toBe("“a” … café © ™ &#99999999; &#xD800;");
});

describe("apply URLs point at the form, not the posting page", () => {
  it("lever: applyUrl, else hostedUrl/apply", async () => {
    const [j] = await fetchFeed("lever", "acme", feedFetch("lever"));
    expect(j.applyUrl).toBe("https://jobs.lever.co/palantir/6ed76ce8-4156-4b60-b120-403538bd66cd/apply");
    const f = (async () => new Response(JSON.stringify([{ id: "x", text: "Dev", hostedUrl: "https://jobs.lever.co/a/x" }]))) as unknown as typeof fetch;
    expect((await fetchFeed("lever", "a", f))[0].applyUrl).toBe("https://jobs.lever.co/a/x/apply");
  });
  it("ashby: applyUrl, else jobUrl/application", async () => {
    const [j] = await fetchFeed("ashby", "acme", feedFetch("ashby"));
    expect(j.applyUrl).toMatch(/^https:\/\/jobs\.ashbyhq\.com\/Ashby\/[\w-]+\/application$/);
    const f = (async () => new Response(JSON.stringify({ jobs: [{ id: "x", title: "Dev", jobUrl: "https://jobs.ashbyhq.com/a/x" }] }))) as unknown as typeof fetch;
    expect((await fetchFeed("ashby", "a", f))[0].applyUrl).toBe("https://jobs.ashbyhq.com/a/x/application");
  });
});
