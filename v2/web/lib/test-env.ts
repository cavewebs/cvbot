// Gates for e2e-only behaviour (R4). Two reads of NODE_ENV on purpose:
// - BUILD_ENV is the literal process.env.NODE_ENV, which bundlers inline: "production" in every `next build`, so the
//   gated code is dead there whatever the runtime env says;
// - NODE_ENV is read at runtime, because `next dev` inlines "development" and the e2e run sets NODE_ENV=test.
export type TestEnv = { BUILD_ENV?: string; NODE_ENV?: string; flag?: string };

const runtime = (k: string): string | undefined => process.env[k];

export const testEnv = (flag: string): TestEnv => ({ BUILD_ENV: process.env.NODE_ENV, NODE_ENV: runtime("NODE_ENV"), flag: runtime(flag) });

export const testOnly = (env: TestEnv): boolean => env.BUILD_ENV !== "production" && env.NODE_ENV === "test" && env.flag === "1";
