# cvbot v2

Job auto-apply: `db` (Drizzle + Postgres), `worker` (Playwright bot, schedulers, live view), `web` (Next.js 16).
pnpm workspace; run everything from `v2/`.

## Environment variables

Real values only in `.env` (gitignored) or Railway. `.env.example` lists them all.

| Variable | web | worker | Notes |
|---|---|---|---|
| `DATABASE_URL` | yes | yes | Postgres. Tests ignore it and use `TEST_DATABASE_URL`. |
| `AUTH_SECRET` | yes | | `openssl rand -base64 32` |
| `AUTH_RESEND_KEY` | yes | yes | Resend: sign-in mail (web), update mail (worker) |
| `EMAIL_FROM` | yes | yes | |
| `AUTH_TRUST_HOST` | yes | | set `true` on Railway (behind its proxy); not needed locally |
| `ALLOWED_EMAILS` | yes | | comma-separated, case-insensitive; only these can sign in |
| `PUBLIC_URL` | yes | yes | web's public origin (`https://...`). The worker only accepts live-view sockets whose Origin equals it. |
| `NEXT_PUBLIC_LIVE_VIEW_URL` | yes | | worker's public `wss://` origin. **Build-time**: inlined into the client bundle, so set it as a Railway variable before the build and redeploy web after changing it. |
| `BUCKET_ENDPOINT`, `BUCKET_NAME`, `BUCKET_ACCESS_KEY`, `BUCKET_SECRET_KEY`, `BUCKET_REGION` | yes | yes | S3-compatible bucket for CVs and screenshots |
| `ANTHROPIC_API_KEY` | | yes | |
| `LIVE_VIEW_PORT` | | yes | default `8081` |
| `APPLY_MODE` | | yes | see below |
| `CHROMIUM_SANDBOX` | | yes | `1` in the worker image (Chromium sandbox on, R38); unset in tests |
| `CVBOT_PG_PORT`, `TEST_DATABASE_URL` | | | local dev and tests only |

`LIVE_VIEW_SECRET` is not used (the tap token in the URL is the credential).

### APPLY_MODE safety

The worker submits applications **only** when `NODE_ENV=production` **and** `APPLY_MODE=live`. Anything else is a dry run: it fills the form, takes a screenshot, never clicks submit, and ends the application as `skipped` / `dry-run`. Keep `APPLY_MODE` unset until the Task 11 measurement is done. The worker image sets `NODE_ENV=production`, so unsetting `APPLY_MODE` is what keeps it dry.

## Run locally

```sh
cp .env.example .env            # fill in keys; if 5433 is taken set CVBOT_PG_PORT and the ports in the URLs
pnpm install
docker compose up -d postgres   # creates databases cvbot and cvbot_test
export $(grep -v '^#' .env | sed 's/ *#.*//' | xargs)   # or use your own env loader
pnpm db:migrate
pnpm --filter @cvbot/worker start   # worker (needs Chromium: pnpm --dir worker exec playwright install chromium)
pnpm --filter @cvbot/web dev        # web on :3000
```

Or the worker in its image: `docker compose --profile app up --build worker`.

## Tests

```sh
docker compose up -d postgres
pnpm test                       # vitest, projects db + worker + web; migrates cvbot_test itself
pnpm typecheck
pnpm --filter @cvbot/web e2e    # browser e2e (starts next dev)
```

Inside the worker image (runs as `pwuser`; pass `-e CHROMIUM_SANDBOX=0` since the default Docker seccomp profile blocks the sandbox): `docker run --rm --network <net> --entrypoint sh -e TEST_DATABASE_URL=... cvbot-worker -c 'Xvfb :99 & cd /app && pnpm exec vitest run'` (db + worker projects; web is not installed in that image).

## Deploy to Railway (steps for Tim)

Nothing here has been created or deployed yet. The repo root is the old PHP app, so each service must be pointed at `v2`.

1. New project (or existing). Add **Postgres** and a **Bucket**.
2. Add service **web** from this GitHub repo: Settings > Source > **Root Directory** `v2`; Config as Code > **config file path** `/v2/web/railway.json` (Railway docs mark config-as-code as deprecated for new services in favour of Infrastructure as Code, legacy files work until 2027-01-01; if the dashboard wants the path relative to the root directory, use `/web/railway.json`). The file sets: Dockerfile `web/Dockerfile`, pre-deploy `pnpm --dir /app db:migrate`, healthcheck `/signin`, restart on failure.
3. Add service **worker** the same way with `/v2/worker/railway.json`.
4. Variables, per the table above. Use reference variables for `DATABASE_URL` (`${{Postgres.DATABASE_URL}}`) and the bucket. Give **web** and **worker** public domains. Set `PUBLIC_URL` to web's domain on both, and `NEXT_PUBLIC_LIVE_VIEW_URL` on web to `wss://<worker domain>`. Worker domain target port: `8081`. Leave `APPLY_MODE` unset.
5. Deploy web first (its pre-deploy command runs the migrations), then worker.
6. Smoke test (brief Step 3): sign in with an allowlisted email, upload a CV, wait one scoring cycle, prepare one application in review mode with `APPLY_MODE` unset: it must end `skipped` / `dry-run` with a screenshot.

### Chromium sandbox (R38): live mode blocked until verified on Railway

The worker image runs as `pwuser` (not root) and launches the apply and PDF browsers with `chromiumSandbox: true` (`CHROMIUM_SANDBOX=1`); Playwright otherwise adds `--no-sandbox`. **Status: the sandbox does not start on Docker Desktop with Docker's default seccomp profile** (`No usable sandbox!`, because user namespaces are blocked). It starts with seccomp relaxed (diagnostic only, `seccomp=unconfined`), so the cause is the seccomp filter. The narrow fix is a seccomp profile that adds user-namespace creation to Docker's default, such as Playwright's documented `seccomp_profile.json` (`docker run --security-opt seccomp=<file>`); `--cap-add SYS_ADMIN` also works but is broader and is not recommended. Railway does not expose docker run flags, so **whether the sandbox starts on Railway is unverified**. If the worker fails to launch Chromium there, that is visible at the first dry run. Tim then decides knowingly (setting `CHROMIUM_SANDBOX=0` runs Chromium without its sandbox, as a non-root user). Do not set `APPLY_MODE=live` until this is verified on Railway or accepted.

### Graceful shutdown

The worker waits up to 60 s for in-flight submits after SIGTERM. Docker/compose: `stop_grace_period: 90s` (set). Railway: `drainingSeconds: 90` in `worker/railway.json` (set), or the service variable `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=90`, or Settings > Deploy > draining time. Railway's docs give no default or maximum, so confirm the value took effect in the dashboard.

### Private-network egress (deploy requirement)

The live view's in-process proxy already aborts requests to localhost/private/link-local addresses, but Chromium can still reach them by DNS rebinding or WebRTC. The worker container should also be blocked at network level from private ranges (10/8, 172.16/12, 192.168/16, 169.254/16, 127/8, fc00::/7, fe80::/10).

What Railway offers (per its outbound-networking docs): static outbound IPs (Pro), opt-in outbound IPv6, SMTP restrictions by plan. **No egress firewall or deny-list is documented.** Railway services share a private network (`*.railway.internal`) inside a project environment, so a compromised worker browser could reach Postgres and web there. Options: run the worker in its own Railway project/environment and give it Postgres through the public TCP proxy (loses private-network DB access, so use TLS and a dedicated DB user), or host the worker where a firewall rule is possible. Decision needed from Tim before enabling live mode; not solved by the config in this repo.

### Edge logs and the tap token

The tap token is in the WebSocket path (`/tap/<token>/ws`). Railway's docs say HTTP requests are recorded for services with a public domain and appear in the Network Logs tab, but the pages read do not say whether the path of a WebSocket upgrade is recorded, whether query strings are redacted, or what the log retention is: **unknown, check** (look at a real `/tap/.../ws` request in the worker's HTTP logs after the first live view). Treat the token as visible to anyone with access to the project's logs: it is single-use per application and expires with `tap_expires_at`.

## Images

`worker/Dockerfile`: `mcr.microsoft.com/playwright:v1.66.0-noble` (must match `playwright` in `worker/package.json`), plus Xvfb, fonts-liberation, fonts-noto, Playwright Chromium. `worker/entrypoint.sh` (as `pwuser`) starts Xvfb on `DISPLAY=:99`, then `exec`s `node --import tsx src/main.ts` (tsx, because node's built-in TypeScript stripping rejects `tailor.ts`) so node is PID 1 and gets SIGTERM.

`web/Dockerfile`: multi-stage, `next build` then `next start` (never `next dev`). The runtime stage keeps the whole workspace including dev dependencies so the pre-deploy step can run `drizzle-kit migrate`; `pdf-parse` stays in `serverExternalPackages`.
