import { afterEach, expect, it, vi } from "vitest";
import { probeChromium } from "../src/main.ts";

const sandbox = process.env.CHROMIUM_SANDBOX;
afterEach(() => {
  vi.restoreAllMocks();
  if (sandbox === undefined) delete process.env.CHROMIUM_SANDBOX;
  else process.env.CHROMIUM_SANDBOX = sandbox;
});

it("a Chromium that can't start logs one clear line and exits non-zero", async () => {
  const err = vi.spyOn(console, "error").mockImplementation(() => {});
  const exit = vi.fn();
  process.env.CHROMIUM_SANDBOX = "1";
  await probeChromium(async () => { throw new Error("No usable sandbox!"); }, exit as never);
  expect(err).toHaveBeenCalledTimes(1);
  expect(err).toHaveBeenCalledWith("Chromium failed to start (CHROMIUM_SANDBOX=1); see README 'Chromium sandbox'");
  expect(exit).toHaveBeenCalledWith(1);
});

it("a Chromium that starts is closed again and the worker goes on", async () => {
  const exit = vi.fn();
  const launch = vi.fn(async () => {});
  await probeChromium(launch, exit as never);
  expect(launch).toHaveBeenCalledTimes(1);
  expect(exit).not.toHaveBeenCalled();
});
