# cvbot auto-apply, stage 1 (core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in, allowlisted user sets up once, and a worker finds real jobs, scores them, tailors a CV and submits Greenhouse/Lever/Ashby applications in auto or review mode, recording each with proof, handing CAPTCHA challenges to the user by one-tap live view, and emailing updates.

**Architecture:** A pnpm workspace in `v2/` with three packages: `db` (Drizzle schema, migrations, queries shared by both apps), `worker` (Node process: feed ingest, matching, the Playwright apply bot, live view server, mail), and `web` (Next.js App Router UI and API routes). Postgres is the only store and also the job queue (`FOR UPDATE SKIP LOCKED`). Claude does extraction, scoring, tailoring and answers through one wrapper module.

**Tech Stack:** Node 24+, TypeScript, pnpm, Next.js (App Router), Auth.js v5 with the Resend provider, Drizzle ORM + `postgres` driver, Playwright (Chromium), `@anthropic-ai/sdk` with `zod` structured outputs, `pdf-parse`, `mammoth`, `ws`, Vitest, Docker (Postgres 16 for local + tests), Railway.

**Spec:** `docs/superpowers/specs/2026-12-14-auto-apply-design.md` (stage 1 section, plus Shape, Anti-goals, Tests).

## Global Constraints

- All new code under `v2/`. The PHP app is not touched in stage 1.
- `APPLY_MODE` is `dry-run` unless `NODE_ENV=production` and `APPLY_MODE=live` are both set: dry-run fills and screenshots but never clicks submit.
- Sign-in only for emails in `ALLOWED_EMAILS` (comma-separated, case-insensitive).
- Defaults: auto mode on, daily cap `10`, minimum match score `75`.
- Feed refresh every `6` hours. Jobs absent from a feed are marked closed.
- Retries on `failed`: `2`, then `skipped`. `needs_input` expires after `3` days, `needs_tap` after `24` hours, both to `skipped`.
- Claude models (from the approved design): `claude-haiku-5-5` for CV extraction and scoring, `claude-sonnet-5-5` for tailoring and answers. Both named once, in `worker/src/llm.ts`. Every call checks `stop_reason === "refusal"` before reading output.
- Tailoring never adds an employer, job title, date, degree or certification absent from the profile.
- No CAPTCHA solvers, stealth plugins, fingerprint spoofing or proxy rotation. Chromium runs headed (Xvfb in Docker) with default settings.
- One application per (user, job); one job per (company, external id).
- Tests never contact a live employer page; adapter tests use local fixture HTML.
- Secrets only from env: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `AUTH_SECRET`, `AUTH_RESEND_KEY`, `EMAIL_FROM`, `ALLOWED_EMAILS`, `APPLY_MODE`, `LIVE_VIEW_SECRET`, `PUBLIC_URL`, `BUCKET_*`.

## Review Focus

1. **A form field the adapter has never seen** (file upload for a portfolio, a multi-select, a date picker): it must be read into the form spec and either answered or sent to `needs_input`, never silently left blank on a required field. Test in Task 9 (`unknown required field becomes needs_input`).
2. **A CV upload that is a scanned image PDF or empty DOCX:** extraction gets no text; the user must see "we couldn't read this file" rather than an empty profile. Test in Task 4 (`rejects a file with no extractable text`).
3. **Two worker processes running at once** (Railway restart overlap): no application claimed twice, daily cap not exceeded. Test in Task 7 (`concurrent claims get different rows`, `cap holds under concurrency`).
4. **Job closed between prepare and submit:** the apply URL now 404s or shows "no longer accepting"; must end `skipped` with a reason, not retry forever. Test in Task 10 (`closed posting is skipped`).
5. **User changes their profile after an application reached `ready_for_review`:** the review shows stale content. Re-prepare when profile `updated_at` is newer than the application's `prepared_at`. Test in Task 10 (`stale preparation is redone`).

---

## File Structure

```
v2/
  package.json, pnpm-workspace.yaml, tsconfig.base.json, docker-compose.yml, .env.example, .gitignore
  db/
    src/schema.ts            all tables and enums
    src/client.ts            db(), closeDb()
    src/queue.ts             claim/transition helpers for applications
    src/types.ts             Profile, StandingAnswers, Preferences, FormSpec zod schemas
    drizzle/                 generated migrations
    test/setup.ts            per-test schema reset
  worker/
    src/llm.ts               the only module that calls Claude
    src/feeds/{greenhouse,lever,ashby}.ts, feeds/index.ts, feeds/url.ts
    src/ingest.ts            upsert/close jobs; seed companies
    src/profile.ts           CV file -> text -> Profile
    src/match.ts             candidate filter + scoring
    src/tailor.ts            tailored CV, cover letter, answers, guard
    src/render.ts            Profile -> PDF
    src/adapters/{types,greenhouse,lever,ashby,common}.ts
    src/apply.ts             the application state machine
    src/planner.ts           auto mode: picks matches to start
    src/liveview.ts          screencast WebSocket server
    src/notify.ts            digest + immediate mails
    src/main.ts              loops and schedules
    seed/companies.json
    test/fixtures/feeds/*.json, test/fixtures/forms/*.html
  web/
    app/(auth)/..., app/setup/..., app/feed/..., app/review/[id]/..., app/applications/..., app/tap/[token]/...
    auth.ts                  Auth.js config with allowlist
    lib/actions.ts           server actions writing via db package
```

---

### Task 1: Workspace, Postgres and test harness

**Files:**
- Create: `v2/package.json`, `v2/pnpm-workspace.yaml`, `v2/tsconfig.base.json`, `v2/docker-compose.yml`, `v2/.env.example`, `v2/.gitignore`, `v2/db/package.json`, `v2/db/src/client.ts`, `v2/db/test/setup.ts`, `v2/db/test/client.test.ts`, `v2/vitest.workspace.ts`

**Interfaces:**
- Produces: `db(): PostgresJsDatabase<typeof schema>`, `closeDb(): Promise<void>` from `@cvbot/db`; `resetDb()` test helper truncating all tables.

- [ ] **Step 1:** `docker-compose.yml` with `postgres:16` on host port `5433`, databases `cvbot` and `cvbot_test`. `.gitignore` covers `node_modules`, `.next`, `.env`, `test-results`.
- [ ] **Step 2: Write the failing test** `client.test.ts`: `select 1` through `db()` returns `[{ "?column?": 1 }]`.
- [ ] **Step 3:** `docker compose up -d` then `pnpm -C v2 test` — FAIL (no client).
- [ ] **Step 4:** Implement `client.ts` reading `DATABASE_URL` (tests use `TEST_DATABASE_URL`).
- [ ] **Step 5:** `pnpm -C v2 test` — PASS.
- [ ] **Step 6: Commit** `chore(v2): workspace, postgres, test harness`.

### Task 2: Schema

**Files:**
- Create: `v2/db/src/schema.ts`, `v2/db/src/types.ts`, `v2/db/drizzle/*`, `v2/db/test/schema.test.ts`

**Interfaces:**
- Produces tables: `users`, `profiles`, `preferences`, `companies`, `jobs`, `matches`, `applications`, `saved_answers`, plus Auth.js tables (`accounts`, `sessions`, `verification_tokens`).
- `applicationStatus` enum: `preparing | ready_for_review | needs_input | queued | running | needs_tap | submitted | failed | skipped`.
- `applications` columns beyond the spec list: `attempts int default 0`, `prepared_at`, `form_spec jsonb`, `content jsonb` (tailored CV text, letter, answers), `cv_pdf_key`, `screenshot_key`, `reason text`, `tap_token text`, `tap_expires_at`, `input_expires_at`, `claimed_at`, `submitted_at`.
- `preferences` columns: `keywords text[]`, `locations text[]`, `remote_ok bool`, `seniority text`, `excluded_companies text[]`, `mode ('auto'|'review') default 'auto'`, `daily_cap int default 10`, `min_score int default 75`, `auto_consent_at timestamptz null`.
- zod in `types.ts`: `Profile`, `StandingAnswers`, `FormField { id, label, type: 'text'|'textarea'|'select'|'multiselect'|'checkbox'|'radio'|'file'|'date', options?: string[], required: boolean }`, `FormSpec { fields: FormField[], hasCoverLetter: boolean, hash: string }`, `AppContent { cvText, coverLetter?, answers: Record<fieldId,string> }`.

- [ ] **Step 1: Write failing tests**: `duplicate application for same user and job is rejected` (insert twice, second throws code `23505`); `duplicate job for same company and external id is rejected`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement schema; `pnpm -C v2/db drizzle-kit generate`; test setup runs migrations once.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(db): schema for stage 1`.

### Task 3: Feed parsers, URL parsing, ingest

**Files:**
- Create: `v2/worker/src/feeds/{greenhouse,lever,ashby,index,url}.ts`, `v2/worker/src/ingest.ts`, `v2/worker/seed/companies.json`, `v2/worker/test/fixtures/feeds/{greenhouse,lever,ashby}.json`, `v2/worker/test/feeds.test.ts`, `v2/worker/test/ingest.test.ts`

**Interfaces:**
- Produces: `type NormalizedJob = { externalId: string; title: string; location: string; remote: boolean; description: string; applyUrl: string }`
- `fetchFeed(kind: AtsKind, slug: string, fetchFn = fetch): Promise<NormalizedJob[]>`
- `parseJobUrl(url: string): { kind: AtsKind; slug: string; externalId: string } | null`
- `ingestCompany(companyId: string): Promise<{ added: number; closed: number }>`
- `addJobFromUrl(url: string): Promise<{ jobId: string } | { error: 'unsupported' | 'not_found' }>`
- `seedCompanies(): Promise<void>` (idempotent)

- [ ] **Step 1:** Record one real response from each public API into the fixture files (one-time `curl`, trimmed to 3 jobs, descriptions kept). Seed list: about 60 Greenhouse/Lever/Ashby companies spread across non-tech sectors too (healthcare, retail, logistics, finance, education, NGOs) as well as tech.
- [ ] **Step 2: Write failing tests**:
  - `parses greenhouse feed`: 3 jobs; first has non-empty `title`, `applyUrl` starting `https://`, HTML stripped from `description`.
  - same for lever, ashby.
  - `parseJobUrl` table: `https://job-boards.greenhouse.io/acme/jobs/123` → `{greenhouse, acme, 123}`; `https://boards.greenhouse.io/acme/jobs/123?gh_src=x` same; `https://jobs.lever.co/acme/1f2e-...` → lever; `https://jobs.ashbyhq.com/acme/uuid` → ashby; `https://linkedin.com/jobs/1` → `null`.
  - `ingest adds new and closes missing`: run with fixture of 3, then with 2 → `{added:0, closed:1}` and that job `open=false`.
  - `ingest is idempotent`: running twice with same feed leaves 3 rows.
- [ ] **Step 3:** Run — FAIL.
- [ ] **Step 4:** Implement. Remote flag: location or title contains "remote" (case-insensitive) or the feed's own remote field where present.
- [ ] **Step 5:** Run — PASS.
- [ ] **Step 6: Commit** `feat(worker): job feeds and ingest`.

### Task 4: Claude wrapper and CV extraction

**Files:**
- Create: `v2/worker/src/llm.ts`, `v2/worker/src/profile.ts`, `v2/worker/test/profile.test.ts`, `v2/worker/test/fixtures/cv/{sample.pdf,sample.docx,scanned.pdf}`

**Interfaces:**
- `llm.ts`: `structured<T>(opts: { model: 'fast' | 'smart'; system: string; user: string | ContentBlockParam[]; schema: ZodType<T>; effort?: 'low'|'medium'|'high' }): Promise<T>`. `fast` = `claude-haiku-5-5`, `smart` = `claude-sonnet-5-5`. Uses `client.messages.parse` with `output_config: { format: zodOutputFormat(schema), effort }`; throws `LlmRefusal` on `stop_reason === "refusal"` and `LlmParseError` when `parsed_output` is null. Tests inject a fake via `setLlm(fake)`.
- `profile.ts`: `extractText(file: Buffer, mime: string): Promise<string>` (pdf-parse / mammoth); `extractProfile(file: Buffer, mime: string): Promise<Profile>`; throws `UnreadableCv` when extracted text is under 200 characters.

- [ ] **Step 1: Write failing tests**: `extracts text from pdf and docx` (contains a known name from the fixture); `rejects a file with no extractable text` (scanned.pdf → `UnreadableCv`); `extractProfile returns schema-valid profile` (fake LLM returns fixture JSON; result passes `Profile.parse`); `refusal surfaces as LlmRefusal`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement. Extraction prompt: copy facts only, leave unknown fields empty, never infer dates.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(worker): llm wrapper and CV extraction`.

### Task 5: Matching

**Files:**
- Create: `v2/worker/src/match.ts`, `v2/worker/test/match.test.ts`

**Interfaces:**
- `candidateJobs(userId: string, limit: number): Promise<Job[]>` — open jobs, not yet in `matches` for this user, filtered by keywords (any keyword in title, case-insensitive), locations or `remote_ok && remote`, excluded companies; newest first.
- `scoreNewMatches(userId: string, perRun = 40): Promise<number>` — scores candidates with `structured({model:'fast', effort:'low', schema: z.object({score: z.number().int().min(0).max(100), reason: z.string().max(200)})})`, inserts `matches`.

- [ ] **Step 1: Write failing tests**: `filters by keyword and location`; `remote_ok includes remote jobs anywhere`; `excluded company never appears`; `already-scored jobs are not rescored`; `scores at most perRun jobs`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(worker): matching`.

### Task 6: Tailoring, answers and the guard

**Files:**
- Create: `v2/worker/src/tailor.ts`, `v2/worker/test/tailor.test.ts`

**Interfaces:**
- `prepareContent(profile: Profile, standing: StandingAnswers, saved: SavedAnswer[], job: Job, form: FormSpec): Promise<{ content: AppContent; unanswered: FormField[] }>`
- Answer order per field: standing answer by known field id/label, then `saved_answers` by normalised question (lowercase, punctuation and whitespace collapsed), then Claude (`smart`) which returns `{ answer: string | null }` — `null` means "cannot answer from the profile"; required fields with `null` go into `unanswered`.
- Demographic questions (label matches gender, race, ethnicity, veteran, disability, sexual orientation) use the standing answer, default "Decline to answer" or the closest option meaning that.
- `guardTailoring(profile: Profile, cvText: string): string[]` — returns the list of employers, titles, years (four-digit `19xx|20xx`) and degree/certification names in `cvText` not present in the profile. `prepareContent` retries once if non-empty, then throws `TailoringViolation`.

- [ ] **Step 1: Write failing tests**:
  - `guard flags an invented employer` ("Google" not in profile → `["Google"]`).
  - `guard flags an invented year`.
  - `guard passes a reworded but faithful CV` → `[]`.
  - `standing answer wins over saved and llm` (fake LLM asserts not called).
  - `unknown required field becomes needs_input` (LLM returns null → field in `unanswered`).
  - `demographic question defaults to decline`.
  - `cover letter only when form has one`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(worker): tailoring, answers, guard`.

### Task 7: Queue and planner

**Files:**
- Create: `v2/db/src/queue.ts`, `v2/worker/src/planner.ts`, `v2/db/test/queue.test.ts`, `v2/worker/test/planner.test.ts`

**Interfaces:**
- `claimNext(statuses: ApplicationStatus[]): Promise<Application | null>` — one row in a transaction with `FOR UPDATE SKIP LOCKED`, sets `claimed_at`; `preparing` and `queued` are the claimable statuses.
- `transition(id: string, from: ApplicationStatus[], to: ApplicationStatus, patch?: Partial<Application>): Promise<boolean>` — conditional update; `false` if the row was not in `from`.
- `appliedToday(userId: string): Promise<number>` — applications created since UTC midnight, excluding `skipped`.
- `startApplication(userId: string, jobId: string): Promise<string | null>` — inserts `preparing`; `null` on duplicate or cap reached (checked inside a transaction holding `pg_advisory_xact_lock(hashtext(userId))`).
- `planAuto(): Promise<number>` — for each user with `mode='auto'` and `auto_consent_at` not null: start best unapplied matches with `score >= min_score` until `daily_cap`.
- `expireStale(): Promise<void>` — `needs_input` past `input_expires_at` and `needs_tap` past `tap_expires_at` → `skipped`.

- [ ] **Step 1: Write failing tests**:
  - `concurrent claims get different rows` (two parallel `claimNext` on 2 rows → 2 distinct ids; on 1 row → one null).
  - `cap holds under concurrency` (cap 3, 10 parallel `startApplication` → exactly 3 rows).
  - `auto mode never runs without consent` (mode auto, consent null → 0 started).
  - `review mode users are not planned`.
  - `respects min_score`.
  - `skipped applications free the slot`.
  - `expireStale skips expired needs_tap and needs_input`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat: postgres queue and auto planner`.

### Task 8: CV PDF rendering

**Files:**
- Create: `v2/worker/src/render.ts`, `v2/worker/src/templates/cv.html.ts`, `v2/worker/test/render.test.ts`

**Interfaces:**
- `renderCvPdf(profile: Profile, cvText: string): Promise<Buffer>` — one clean single-column HTML template, `page.pdf({ format: 'A4' })`, shared browser instance.
- `storeFile(key: string, body: Buffer, contentType: string): Promise<void>` / `readFile(key: string): Promise<Buffer>` — S3-compatible bucket via `@aws-sdk/client-s3`; local disk under `v2/.data/` when `BUCKET_ENDPOINT` is unset.

- [ ] **Step 1: Write failing test** `renders a pdf`: output starts with `%PDF`, and `extractText` on it contains the profile name.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(worker): CV pdf rendering and file storage`.

### Task 9: Greenhouse adapter

**Files:**
- Create: `v2/worker/src/adapters/{types,common,greenhouse}.ts`, `v2/worker/test/fixtures/forms/greenhouse.html`, `v2/worker/test/fixtures/forms/greenhouse-captcha.html`, `v2/worker/test/fixtures/forms/greenhouse-confirm.html`, `v2/worker/test/adapters.greenhouse.test.ts`

**Interfaces:**
- `types.ts`: `interface Adapter { kind: AtsKind; readForm(page: Page): Promise<FormSpec>; fill(page: Page, spec: FormSpec, content: AppContent, profile: Profile, cvPath: string): Promise<void>; submit(page: Page): Promise<SubmitResult> }`; `type SubmitResult = { kind: 'confirmed' } | { kind: 'challenge' } | { kind: 'closed' } | { kind: 'error'; message: string } | { kind: 'dry_run' }`.
- `common.ts`: `detectChallenge(page: Page): Promise<boolean>` (visible reCAPTCHA/hCaptcha/Turnstile iframe or challenge text); `detectClosed(page)`; `formHash(fields)`; the `APPLY_MODE` check lives here (`isLive(): boolean`) and `submit` returns `dry_run` without clicking when not live.
- The fixture is a saved copy of a real Greenhouse application page, assets inlined, served by a local `http.createServer` in the test.

- [ ] **Step 1:** Save the fixture: one real Greenhouse form with at least a resume upload, a cover letter field, one select, one custom textarea question, and the demographic section. Make a `-captcha` variant with a visible challenge iframe and a `-confirm` page.
- [ ] **Step 2: Write failing tests**:
  - `readForm lists every field` (expected ids, types, required flags; `hasCoverLetter: true`).
  - `fill sets every field and attaches the resume` (input values read back; file input has 1 file).
  - `dry-run never clicks submit` (a click listener on the submit button records nothing; result `dry_run`).
  - `live submit reaches confirmation` (with `isLive` stubbed true, fixture posts to `-confirm`; result `confirmed`).
  - `visible challenge returns challenge`.
- [ ] **Step 3:** Run — FAIL. **Step 4:** Implement. **Step 5:** Run — PASS.
- [ ] **Step 6: Commit** `feat(worker): greenhouse adapter`.

### Task 10: Apply state machine and worker main loop

**Files:**
- Create: `v2/worker/src/apply.ts`, `v2/worker/src/main.ts`, `v2/worker/test/apply.test.ts`

**Interfaces:**
- `runPrepare(app: Application): Promise<void>` — `preparing` → open URL, `readForm`, `prepareContent`, `renderCvPdf`, store → `needs_input` (with `input_expires_at` = now + 3 days) if `unanswered` non-empty, else `ready_for_review` (review mode) or `queued` (auto mode). Sets `prepared_at`, `form_spec`, `content`.
- `runSubmit(app: Application): Promise<void>` — `queued` → `running` → open URL, `readForm`; if `hash` differs from stored → back to `preparing`; else `fill` + `submit`: `confirmed` → `submitted` with screenshot; `dry_run` → `submitted`-equivalent `skipped` with reason `dry-run` (so dev runs never look real); `challenge` → `needs_tap` with `tap_token` (random 32 bytes, base64url) and `tap_expires_at` = now + 24h; `closed` → `skipped`; `error` → `failed`, `attempts+1`, re-`queued` while `attempts <= 2`, else `skipped`.
- `answerInput(appId: string, answers: Record<string,string>): Promise<void>` — saves to `saved_answers`, sets `preparing`.
- `main.ts`: loops — every 5 s `claimNext(['preparing','queued'])` and dispatch (concurrency 2); every 6 h ingest all companies; every 15 min `scoreNewMatches` for each user, `planAuto`, `expireStale`; daily digest at 08:00 UTC (Task 14). Graceful shutdown on SIGTERM.
- Before submit, if profile `updated_at > prepared_at`, return to `preparing`.

- [ ] **Step 1: Write failing tests** (fake adapter, fake LLM, real db):
  - `auto mode goes preparing to queued to submitted`.
  - `review mode stops at ready_for_review`.
  - `missing answer goes to needs_input and answering re-prepares`.
  - `changed form returns to preparing`.
  - `challenge sets needs_tap with token and 24h expiry`.
  - `error retries twice then skipped`.
  - `closed posting is skipped`.
  - `stale preparation is redone`.
  - `dry-run never ends submitted`.
  - `same host is not run concurrently` (two queued apps on one ATS host: second starts only after the first ends and 20 s have passed; use fake timers).
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. Per-host limit: at most 1 browser session per ATS host at a time, at least 20 s between sessions on the same host. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(worker): apply state machine and main loop`.

### Task 11: Measurement checkpoint (Tim)

Not code. Needs `ANTHROPIC_API_KEY`, a deployed worker (Task 16 can be pulled forward for this) or a local headed run, and Tim's own profile.

- [ ] **Step 1:** Tim picks 10–20 real Greenhouse postings he genuinely wants to apply to.
- [ ] **Step 2:** Run with `APPLY_MODE=live` in review mode, approving each.
- [ ] **Step 3:** Record in the spec's "Bot checks" section: submitted untouched / `needs_tap` / failed, and from which network (local vs Railway).
- [ ] **Step 4: Commit** `docs: record greenhouse pass rate`.

### Task 12: Lever and Ashby adapters

**Files:**
- Create: `v2/worker/src/adapters/{lever,ashby}.ts`, fixtures `forms/{lever,ashby}{,-confirm}.html`, tests `adapters.lever.test.ts`, `adapters.ashby.test.ts`; Modify: `adapters/index.ts` (registry `adapterFor(kind)`).

- [ ] **Step 1:** Save fixtures as in Task 9.
- [ ] **Step 2:** Write the same five tests as Task 9 for each. Run — FAIL.
- [ ] **Step 3:** Implement. Run — PASS.
- [ ] **Step 4: Commit** `feat(worker): lever and ashby adapters`.

### Task 13: Web app — sign-in, setup, feed, review, tracker

**Files:**
- Create: `v2/web/auth.ts`, `v2/web/middleware.ts`, `v2/web/lib/actions.ts`, pages under `v2/web/app/`: `signin`, `setup/cv`, `setup/profile`, `setup/preferences`, `setup/answers`, `setup/mode`, `feed`, `review/[id]`, `applications`, `applications/[id]`; tests `v2/web/test/auth.test.ts`, `v2/web/test/actions.test.ts`, `v2/web/e2e/flow.spec.ts` (Playwright against `next dev` and the test db).

**Interfaces:**
- `isAllowed(email: string): boolean` used in Auth.js `signIn` callback.
- Server actions: `uploadCv(form: FormData)` (calls `extractProfile`; shows the `UnreadableCv` message "We couldn't read text from this file. Try a PDF exported from Word or Google Docs, not a scan."), `saveProfile(p: Profile)` (bumps `updated_at`), `savePreferences(p)`, `saveStandingAnswers(a)`, `setMode(mode, cap, minScore, consent: boolean)` (auto requires `consent === true`; sets `auto_consent_at`), `addJobLink(url)`, `prepareApplication(jobId)`, `approveApplication(id, edited: AppContent)` (`ready_for_review` → `queued`), `submitAnswers(id, answers)`, `setManualStatus(id, label: 'interview'|'offer'|'rejected')` (stored in `applications.reason`-adjacent column `outcome`; add column in this task's migration).
- Consent screen copy (exact): "Auto-apply will send applications in your name, with your tailored CV and answers, without showing you each one first. You'll get a daily email of everything sent. You can switch to reviewing each application at any time."
- Review page shows: CV diff (original summary/bullets vs tailored, word-level), cover letter (editable), every answer (editable), Approve button.
- Tracker list columns: company, title, status, date; detail shows CV PDF link, letter, answers, screenshot.

- [ ] **Step 1: Write failing tests**: `isAllowed` (case-insensitive, trims, empty list allows nobody); `auto mode requires consent` (`setMode('auto', ..., false)` throws); `approve only from ready_for_review`; e2e `flow.spec.ts`: sign in via test-only credential bypass (enabled when `NODE_ENV=test`), upload fixture CV (fake LLM), save preferences, see a seeded match, prepare, review, approve, see it `queued` in the tracker.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(web): sign-in, setup, feed, review, tracker`.

### Task 14: Email updates

**Files:**
- Create: `v2/worker/src/notify.ts`, `v2/worker/test/notify.test.ts`

**Interfaces:**
- `sendDigest(userId: string, since: Date): Promise<boolean>` — one email listing: submitted (company, title), waiting for an answer (link to `/review/[id]`), waiting for a tap (link to `/tap/[token]`), skipped (count with reasons). Sends nothing if all lists are empty.
- `sendTapNow(appId: string): Promise<void>` — called by `runSubmit` on `challenge`: subject "One tap needed: <company> application", link to `${PUBLIC_URL}/tap/${token}`, states the 24-hour expiry.
- Mail via Resend HTTP API with `EMAIL_FROM`; injectable sender for tests.

- [ ] **Step 1: Write failing tests**: `digest lists each section`; `empty day sends nothing`; `tap mail contains the link and expiry`.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(worker): email updates`.

### Task 15: One-tap live view

**Files:**
- Create: `v2/worker/src/liveview.ts`, `v2/web/app/tap/[token]/page.tsx`, `v2/web/app/tap/[token]/viewer.tsx`, `v2/worker/test/liveview.test.ts`

**Interfaces:**
- Worker HTTP+WS server on `LIVE_VIEW_PORT` (public via Railway domain). `GET /tap/:token/ws`: looks up a `needs_tap` application with that token and unexpired `tap_expires_at`; otherwise closes with code `4404`.
- On connect: launch a headed page, run `fill` up to the point before submit, click submit, then stream `Page.startScreencast` frames (JPEG, quality 60) as binary messages; accept `{type:'click',x,y}`, `{type:'key',key}`, `{type:'type',text}` messages and dispatch with `Input.dispatchMouseEvent` / `Input.dispatchKeyEvent` / `page.keyboard.type`, scaling coordinates from the client's frame size.
- Poll every second: on confirmation page → `submitted` with screenshot, send `{type:'done'}`, close. Session ends after 10 minutes idle.
- Token in the URL is the only credential: 32 random bytes, single application, cleared on `submitted`/`skipped`.
- Viewer: full-width canvas, taps/clicks mapped to frame coordinates, an on-screen keyboard input for mobile, and a "Done" state.

- [ ] **Step 1: Write failing tests** (against the `-captcha` fixture whose "challenge" is a button that, when clicked, reveals the confirmation): `bad or expired token is refused with 4404`; `client click is forwarded and completes the application` (WS client sends a click at the button's coordinates; status becomes `submitted`; token cleared).
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat: one-tap live view for challenges`.

### Task 16: Deploy to Railway

**Files:**
- Create: `v2/worker/Dockerfile` (base `mcr.microsoft.com/playwright:<version matching package>`, Xvfb started by an entry script, `DISPLAY=:99`), `v2/web/Dockerfile` or Railway Nixpacks config, `v2/railway.json` per service, `v2/README.md` (env vars, local run, deploy).

- [ ] **Step 1:** Worker container runs `pnpm -C worker start` and the test suite passes inside it: `docker build` then `docker run ... pnpm test` — PASS.
- [ ] **Step 2:** Create Railway services (web, worker, Postgres, bucket) in Tim's project; set env vars; run migrations as the web service's pre-deploy command.
- [ ] **Step 3:** Smoke: sign in with an allowlisted email, upload CV, see matches within one scoring cycle, prepare one application in review mode with `APPLY_MODE` unset → ends `skipped` with reason `dry-run` and a screenshot of the filled form.
- [ ] **Step 4: Commit** `chore: railway deploy config`.

---

## Self-review notes

- Spec coverage: sign-in/allowlist (13), setup incl. consent (13), data (2), feeds and paste link (3, 13), matching (5), two-visit applying and statuses (10), answers and saved answers (6, 10), bot checks and one-tap (9, 15), measurement (11), updates (14), tracker incl. manual status (13), safety: dry-run (9, 10), fixtures (9, 12), rate limit per ATS host — added below, tests list (2, 3, 6, 7, 9, 10).
- Gap fixed: **per-host rate limit** — `main.ts` (Task 10) runs at most 1 concurrent browser session per ATS host and waits at least 20 s between sessions on the same host; test `same host is not run concurrently` added to Task 10 Step 1.
- Names checked across tasks: `structured`, `prepareContent`, `FormSpec.hash`, `claimNext`, `transition`, `startApplication`, `adapterFor`, `sendTapNow`.
