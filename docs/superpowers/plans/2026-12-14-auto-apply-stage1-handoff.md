# Auto-apply stage 1: handoff

Stage 1 is built on `feature/auto-apply-v2` (v2/: db, worker, web). Every task passed its own review. The final whole-branch review says it is ready to merge. Live submission stays off until every item under "Before live mode" is done.

## Before live mode (Tim)

1. **Task 11: measurement.** Run supervised applications on real forms:
   - Start in dry run on a real Ashby page. Its fixture was hand-built, and a Yes/No button that is not `type=button` makes the bot skip, by design.
   - Watch the Lever location field.
   - Watch the hCaptcha rate. Record the one-tap rate in the spec.
2. **Railway (R5).**
   - Create the web, worker, Postgres and bucket services.
   - Set the env vars listed in v2/README.md.
   - Run the smoke test. With `APPLY_MODE` unset, it should end as `skipped`/`dry-run`, with a screenshot.
3. **Chromium sandbox (R38).**
   - The sandbox fails under Docker's default seccomp profile, and on Railway it has not been tested.
   - Either confirm it starts on Railway, or knowingly set `CHROMIUM_SANDBOX=0`.
   - The worker exits at boot with a clear message if Chromium can't start.
4. **Private-range egress.**
   - Railway documents no way to stop the worker reaching private addresses.
   - The live view's in-process proxy covers only live-view sessions.
5. **Edge logs.** Check whether Railway logs WebSocket paths. The tap token is in the path.
6. **Live view on a phone.** It has not yet been tried on a real device.
7. **Keys.** Anthropic, Resend, `AUTH_SECRET`, `ALLOWED_EMAILS`.

## Small follow-ups (reviewed, not blocking merge)

- **Consent pattern for text fields.** Narrow it to attestation phrasing ("I certify…", "by typing…"). Today "List your certifications" goes to the user every time.
- **Worker entrypoint.** Wait for the Xvfb socket before starting node, so the start-up probe can't race it.
- **Aborted pre-click run.** It should go back to `queued`, rather than waiting for the 30-minute sweep to mark it unconfirmed.
- **Old per-run CV PDFs.** They are never cleaned up.
- **Egress proxy.** Its idle timeouts and abort propagation have no tests.
- **Tap tokens.** They are stored raw. Use a separate link id if they are ever hashed.
- **Deploy.** Two worker replicas would break the per-host limit and send each digest twice, so run one worker until there is a database lock.

## Rulings

These are decisions made during the build. Each line gives the cost if it is wrong.

- R1: a dry run ends `skipped`/`dry-run` with a screenshot, so dev runs never look submitted. Cost: a status rename.
- R2: `runSubmit` calls an `onChallenge` hook, wired to the tap email. Cost: one line.
- R3: Task 11 was parked for Tim, because it needs real applications in his name. Cost: none.
- R4/R28: the e2e sign-in bypass works only with `E2E_AUTH_BYPASS=1`, at runtime `NODE_ENV=test`, in a non-production build. Cost if wrong: an auth bypass, so it was reviewed as a security issue.
- R5: Task 16 built the config only. Creating Railway services is Tim's step. Cost: none.
- R6: fixtures are hand-built from real ATS markup where pages couldn't be saved. Cost: real pages may differ (Task 11).
- R7: the Postgres port is configurable (`CVBOT_PG_PORT`), with vitest projects config. Cost: none.
- R8: the jobs table uses `url` and `closed_at`. Cost: none.
- R9: job, form and CV text is wrapped as untrusted data in prompts, and the web renders LLM text as plain text. Cost: none.
- R10: "remote OK" with no locations means remote jobs only. Cost: one OR clause.
- R11: standing answers include demographics, defaulting to "Decline to answer". Cost: a small schema edit.
- R12: tailoring is structured. CV headers (employer, title, dates) are rendered from the profile, never by the model. Cost: less layout freedom.
- R13: authorisation, sponsorship, salary, notice, start date and consent questions that standing data can't answer exactly go to the user. Cost: more questions.
- R14: there is a 15-minute claim lease. Cost: one constant.
- R15: `startApplication` re-checks job open, mode, consent and match state inside its lock. Cost: one parameter.
- R16: the job moves from queued to running before any click. Cost: one transition.
- R17: adapters fill contact, résumé and letter fields themselves, and those never reach the LLM. Cost: one function per adapter.
- R18/R21: any outcome after the click that is neither confirmed nor a challenge is `failed`/`unconfirmed`. It is never retried, and the user is told to check with the employer. Cost: a lost application rather than a duplicate.
- R19/R20: consent choice fields and file fields go to the user. Cost: more questions.
- R22: a required non-CV upload ends `skipped`/`needs-upload`. Cost: those jobs are skipped.
- R23: link fields come only from profile links, and any LLM answer containing a URL must match the profile exactly. Cost: unmatched link fields are filled by hand.
- R24: Lever's "Current company" comes from the profile's role with no end date. Cost: it is blank if there is none.
- R25: the web app never loads Playwright. Cost: a file move.
- R26: approving re-prepares if the profile changed since preparation. Cost: an extra review round.
- R27: every web action is scoped to the session user. Cost: none.
- R29: JWT sessions, with the allowlist re-checked on every request. Cost: sign-out doesn't revoke a stolen token before it expires.
- R30: digest dedupe uses `users.digest_sent_at`. Cost: one column.
- R31: links go to `/applications/[id]` for answers and `/review/[id]` for review, with a "check with the employer" section. Cost: none.
- R32: emails carry only company and title, escaped, with no CV, letter or answers. Cost: none.
- R33: the live view respects dry run. Cost: none.
- R34: one live session per application. A closed session with the form still showing goes back to `needs_tap`; if the form is gone, it ends unconfirmed. Sessions are capped at 20 minutes. Cost: none.
- R35: the live browser is fenced:
  - it may stay only on ATS hosts;
  - private addresses are blocked through a proxy;
  - the Origin header is checked;
  - input is rate-limited;
  - at most 3 sessions run at once.

  Cost: none.
- R36: live sessions skip the per-host queue, and `LIVE_VIEW_SECRET` is unused. Cost: none.
- R37: `/tap/[token]` is public, and the token is the credential. Cost: none.
- R38: the worker runs as non-root with the Chromium sandbox on by default. Cost: it may not start on Railway (see above).
- R39: switching to review mode holds queued applications for approval. Cost: one extra click.
- R40: applications waiting for review expire after 7 days. Cost: unreviewed applications drop.
