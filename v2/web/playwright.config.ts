import { defineConfig } from "@playwright/test";
import { BASE, PORT, TEST_DB } from "./e2e/env.ts";

// e2e: `next dev` against the test database, with the R4 sign-in bypass and the fake LLM. Nothing external is contacted.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  timeout: 120_000,
  use: { baseURL: BASE },
  webServer: {
    command: `pnpm exec next dev -p ${PORT}`,
    url: `${BASE}/signin`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      ...(process.env as Record<string, string>),
      NODE_ENV: "test",
      E2E_AUTH_BYPASS: "1",
      E2E_FAKE_LLM: "1",
      DATABASE_URL: TEST_DB,
      AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else",
      AUTH_TRUST_HOST: "true",
      AUTH_URL: BASE,
      ALLOWED_EMAILS: "e2e@example.test",
      AUTH_RESEND_KEY: "", // never called: the test signs in through the bypass
      ANTHROPIC_API_KEY: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
