import type { ApplicationStatus } from "@cvbot/db";

export const STATUS: Record<ApplicationStatus, string> = {
  preparing: "Preparing",
  ready_for_review: "Ready for your review",
  needs_input: "Needs your answer",
  queued: "Queued to send",
  running: "Sending",
  needs_tap: "Needs a tap",
  submitted: "Submitted",
  failed: "Failed",
  skipped: "Skipped",
};

export const day = (d: Date) => d.toISOString().slice(0, 10);
