// The web app's only door into the worker package. Everything here is Playwright-free (R25):
// test/no-playwright.test.ts fails if that changes.
import { setLlm, type Llm } from "@cvbot/worker/src/llm.ts";
import { testEnv, testOnly } from "./test-env.ts";

export { extractProfile, UnreadableCv } from "@cvbot/worker/src/profile.ts";
export { addJobFromUrl } from "@cvbot/worker/src/ingest.ts";
export { parseJobUrl } from "@cvbot/worker/src/feeds/url.ts";
export { answerInput } from "@cvbot/worker/src/answers.ts";
export { readFile } from "@cvbot/worker/src/storage.ts";

// e2e only (dead code in a production build, see test-env.ts): a canned CV extraction, no Claude call.
if (testOnly(testEnv("E2E_FAKE_LLM"))) {
  setLlm((async () => ({
    contact: { name: "E2E Tester", email: "e2e@example.test" },
    summary: "Engineer who builds reliable web services.",
    experience: [{ employer: "Acme Corp", title: "Engineer", start: "2019", bullets: ["Built APIs", "Ran on-call"] }],
    skills: ["TypeScript"],
  })) as unknown as Llm);
}
