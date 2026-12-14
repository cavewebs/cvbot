# cvbot auto-apply: design

Date: 2026-12-14. Status: awaiting approval. Scope: the full build, four stages.

## Intent

Turn cvbot from a CV builder into a hands-off service that gets its users
interviews. The user sets it up once. After that it finds real jobs, tailors
the CV to each, submits the application on the employer's own site, tracks
replies, and coaches the user when an interview arrives. The user's normal
experience is updates and coaching. The reference product is tsenta.com.

The job feature currently in the repo is a shell (simulated listings, "apply"
saves a row, routes point at missing methods, no pages). Nothing in it is
ported.

## Decided by Tim

- A cloud bot fills and submits employer forms.
- PHP goes away completely.
- It is for existing cvbot users (multi-user, tied to plans).
- Jobs are global and in any field.
- Hands-off: auto mode is the default; approving each application is the opt-in.
- Email is used to pick up verification codes and to detect interview invitations, which trigger interview prep.
- One TypeScript app (approach 1), the application address before Gmail/Yahoo connect.
- Full build of all four stages, not a stage 1 trial.
- Bot checks: an ordinary browser, a one-tap handover to the user when a challenge appears, skip if they don't respond. No CAPTCHA solving or detection evasion (Claude declined to build those; Tim accepted the alternative).

## Goals

1. Set up once: CV, preferences, standing answers, consent to auto-apply.
2. Applications go out daily without the user, each tailored, each recorded with proof.
3. Codes, recruiter replies and interview invitations are handled from the user's application address.
4. An interview invitation produces a prep pack and mock interview without being asked.
5. Plans limit usage and take payment.
6. Everything cvbot does today (chat CV builder, 5 templates, accounts) exists in the new app; existing users and CVs are carried over; the PHP is deleted.

## Non-goals

- Login-walled systems (Workday, Taleo, iCIMS). A fifth stage, designed after stage 2 exists, since they depend on codes.
- LinkedIn / Indeed Easy Apply. Their terms forbid automation.
- Mobile apps, browser extension, WhatsApp/iMessage, MCP server.
- Connecting to Gmail/Yahoo. Later, as an addition to the application address.
- Sending replies to recruiters. The app drafts; the user sends from their own inbox.

## Anti-goals

- Inventing experience, qualifications or dates. Tailoring only reorders, selects and rephrases what the profile contains.
- Sending anything under a user's name they have neither approved nor opted into.
- Applying twice to the same job for the same user.
- Solving, outsourcing or evading CAPTCHAs and bot checks: no solver services, stealth plugins, fingerprint spoofing or proxy rotation.
- A test or dev run submitting to a real employer.
- Anything that waits on the user indefinitely. Every hand-over expires and the bot moves on.

## Approaches

1. **One TypeScript app (picked).** Next.js web app, Postgres, a Playwright worker, Claude for language work, on Railway. One language for UI and bot, one database.
2. **Keep PHP, add a bot service beside it.** Fastest to a first application, but keeps two stacks, and Tim wants PHP gone.
3. **Python (FastAPI + Playwright).** Works, but UI and bot end up in separate codebases with no gain.

## Shape

The calls from here down are Claude's unless listed under "Decided by Tim".

New code lives in `v2/` beside the PHP until stage 4 deletes the PHP and moves it to the root.

- `v2/web` — Next.js (App Router, TypeScript): pages, API routes, webhooks.
- `v2/worker` — Node process: job ingest, matching, the apply bot, mail handling, live view.
- `v2/db` — Drizzle schema and migrations, shared by both.

Railway: web service, worker service (Playwright Docker image, Chromium with a display via Xvfb), Postgres, one bucket for CV files and screenshots. Postgres is also the queue (`FOR UPDATE SKIP LOCKED`); no Redis.

Claude models: Haiku for scoring and mail classification, Sonnet for tailoring, answers, prep and coaching.

Build order is stage 1 to 4. Each stage gets its own build plan, written when the previous one is working.

## Stage 1: core

### Sign-in

Email magic link (Auth.js, Resend). No passwords, so stage 4 matches existing users by email with nothing to convert. Until billing exists (stage 3), only emails in `ALLOWED_EMAILS` can sign in, so strangers cannot spend Claude credit or send applications.

### Setup (once)

1. Upload a CV (PDF or DOCX). Claude extracts it to a structured profile; the user corrects it.
2. Preferences: titles/keywords, locations, remote, seniority, excluded companies.
3. Standing answers: work authorisation per country, notice period, salary expectation, relocation, and the voluntary demographic questions (default: decline to answer).
4. Mode: **auto** (default) with a daily cap (default 10) and minimum match score (default 75), or **review each**. Choosing auto shows a plain consent screen: applications will be sent in your name without you seeing each one.

### Data

- `users` — email, name, plan, application address (stage 2).
- `profiles` — structured CV as JSON, original file, standing answers.
- `preferences` — the search preferences plus mode, daily cap, minimum score.
- `companies` — ATS kind (`greenhouse` | `lever` | `ashby`) and board slug.
- `jobs` — company, external id, title, location, remote flag, description, apply URL, first/last seen, open/closed. Unique on (company, external id).
- `matches` — user, job, score 0–100, one-line reason, state.
- `applications` — user, job, status, tailored CV file, cover letter, field/answer pairs sent, confirmation screenshot, error text, timestamps. Unique on (user, job).
- `saved_answers` — user, normalised question, answer; reused on later forms.

### Job feed

The worker pulls each company's public feed every 6 hours:

- Greenhouse: `boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true`
- Lever: `api.lever.co/v0/postings/{slug}?mode=json`
- Ashby: `api.ashbyhq.com/posting-api/job-board/{slug}`

All three are public, keyless and cover every job function. Jobs gone from a feed are marked closed.

Which companies: a seed file of board slugs in the repo, plus **paste a job link** (the job is added and its company joins the list for everyone). Coverage starts at the seed list and grows with use; it is not Tsenta's 300,000 pages on day one.

### Matching

1. Postgres filter of open jobs by preferences.
2. Haiku scores the newest unscored candidates against the profile, capped per user per run, returning score and reason.

### Applying

The form's questions are only known once the bot has opened it, so each application is two bot visits.

1. An application starts either automatically (auto mode: best unapplied matches at or above the minimum score, up to the daily cap) or when a review-mode user clicks **Prepare application**. Status `preparing`.
2. The worker opens the apply URL and reads the form: every field, question, options, required or not. It does not fill or submit.
3. Sonnet produces a tailored CV (summary and bullet wording/order only), a cover letter if the form has a field for one, and an answer to each question. Answers come from, in order: standing answers, `saved_answers`, drafting from the profile. The CV is rendered to PDF from an HTML template with Playwright.
4. Review mode: status `ready_for_review`; the user sees the CV diff, letter and every answer, edits, confirms. Auto mode: this step is skipped.
5. Status `queued`. The worker opens the form again, fills it with that content and submits. If the questions changed since step 2, it returns to step 3.
6. It waits for the ATS confirmation page and saves a screenshot and the fields sent. Without a confirmation it is not marked `submitted`.

Other outcomes:

- `needs_input` — a required question that cannot be answered from the profile (Claude must say so rather than guess). The user is asked once, in the next update; the answer is saved for all future forms; the application re-queues. Unanswered after 3 days: `skipped`.
- `needs_tap` — a challenge appeared (see below).
- `failed` — error recorded, retried twice, then `skipped`.
- `skipped` — dropped; the bot moves to the next match and the slot in the daily cap is freed.

### Bot checks

The bot is an ordinary Chromium with a real display, with nothing about it disguised.

When a visible challenge appears or a submission is rejected by a check, the bot closes the browser and sets `needs_tap`. The user gets a notification with a link. Opening it makes the worker re-run that application up to the challenge and stream the browser to the page (Chrome DevTools screencast over a WebSocket, taps and keys sent back). The user completes the check themselves; the bot submits. Links are signed and short-lived. Not tapped within 24 hours: `skipped`.

How often this happens is unknown until measured, and dry-run cannot measure it because checks run on submit. So the first thing built is the Greenhouse adapter, run on Tim's own real applications, counting how many pass untouched. The number sets how prominent the one-tap path needs to be; it is recorded in this document when known.

### Updates

Email only. A daily digest (applied to, replies, anything needing a tap or an answer) and immediate mail for `needs_tap` and, from stage 2, interviews and offers.

### Tracker

A page of applications with status, date and company, and a detail view: tailored CV, letter, answers, screenshot. Status is manually editable until stage 2 automates it.

### Safety

- `APPLY_MODE=dry-run` is the default everywhere except production: the bot fills and screenshots but never clicks submit.
- Adapter tests run against saved copies of real forms served locally.
- Bot runs are rate-limited per ATS host.

## Stage 2: application address, replies, interview prep

### Address

Each user gets `firstname.lastname@apply.<domain>` (numbered on collision), used as the contact email on every application from then on. The subdomain's MX points at an inbound mail service that posts each message to a webhook in `v2/web` (Resend inbound; Postmark is the fallback choice).

### Handling inbound mail

Every message is stored (`emails`: user, from, subject, body, received, kind, application). Haiku classifies it as `code`, `interview`, `offer`, `rejection`, `recruiter`, or `other`, and links it to an application by sender domain, company name and job title.

- `code` — the code or verification link is extracted to `email_codes`. A bot run that hits a verification step waits up to 2 minutes for a fresh code for that user and continues. Not forwarded.
- `interview`, `offer`, `rejection` — the application's status updates; `interview` starts prep.
- Everything except `code` is forwarded to the user's real inbox, showing the original sender's name, with Reply-To set to the original sender so the user's reply goes straight to the recruiter from their own mailbox.

### Email applications

Where a posting says to apply by email, the application is sent from the user's application address with the tailored CV and letter attached. Same modes and caps as form applications.

### Interview prep and coaching

On an `interview` email:

1. An `interviews` row: date/time, format and interviewer names where the mail states them.
2. A prep pack, generated at once: company brief (from the job description and the company's own site), likely questions for this role with suggested answers built from the user's CV, questions to ask them, logistics.
3. A drafted reply for scheduling, for the user to send themselves.
4. Immediate email to the user with all of it, and a reminder the day before.
5. A mock interview: a chat where Claude plays the interviewer for this role, then gives feedback on the answers.

After an `offer`: a short negotiation brief. After a `rejection`: nothing is sent beyond the digest.

## Stage 3: plans and billing

- Plans are rows in a `plans` table: monthly application limit, daily cap ceiling, auto mode allowed or not, price. A free plan gives a small one-time allowance. Only `submitted` applications count; unused ones do not roll over.
- Payment uses the provider the PHP app already uses, with its hosted checkout and a webhook that sets `users.plan` and the renewal date. (Which provider: read from the PHP code at the start of this stage.)
- When this stage ships, `ALLOWED_EMAILS` is removed and sign-up opens.
- Plan names, limits and prices are Tim's to set; the build uses placeholders.

## Stage 4: port the rest, migrate, delete PHP

- **Chat CV builder.** A chat with Claude that interviews the user and fills the same profile JSON that CV upload produces. It replaces the scripted PHP chat.
- **Templates.** The 5 CV designs (`cv1.php`–`cv5.php`) rebuilt as HTML templates over the profile JSON, rendered to PDF with Playwright (replacing dompdf). Used for both plain downloads and tailored CVs.
- **Static pages.** Home, about, pricing, contact, docs.
- **Migration.** A one-off, re-runnable script reading a MySQL dump: users by email; `biodata`, `contact_details`, `summary`, `experience`, `education`, `skills`, `hobbies`, `referees`, `custom_sections` folded into each profile JSON; paid status carried to a plan. It reports counts and anything it could not map.
- **Cutover.** Old URLs redirect to their new pages. Then `application/`, `system/`, the PHP `vendor/`, the old Docker and nginx files are deleted and `v2/` moves to the root.

## Tests

- Feed parsers against recorded JSON from the three APIs.
- Each adapter against a local fixture form: fields filled, file attached, submit not clicked in dry-run.
- Tailoring guard: output contains no employer, title, date or qualification absent from the profile.
- Queue: two workers never claim the same row; unique (user, job) blocks duplicates; daily cap holds.
- Auto mode never runs for a user who has not consented.
- Mail: recorded sample messages classify correctly; a code reaches a waiting bot run; codes are not forwarded.
- Billing: the webhook is verified and idempotent; limits block at the boundary.
- Migration: a fixture dump produces the expected profiles; running it twice changes nothing.

## Left to the builder

Page layout and styling, prompt wording, the seed list, polling intervals, how the diff is drawn, the exact inbound mail provider.

## Needed from Tim

- Now: an Anthropic API key, a Resend key, a Railway project.
- Stage 2: the domain for application addresses, and access to its DNS.
- Stage 3: plan names, limits, prices; payment provider keys.
- Stage 4: a dump of the live database, if there is one with real users.
