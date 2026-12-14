import { readFileSync } from "node:fs";

export const fixture = (k: string) => readFileSync(`${import.meta.dirname}/fixtures/feeds/${k}.json`, "utf8");
export const feedFetch = (k: string) => (async () => new Response(fixture(k))) as unknown as typeof fetch;
