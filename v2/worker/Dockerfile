# Build context is v2/ (docker build -f worker/Dockerfile .). Playwright tag must match worker/package.json's playwright.
FROM mcr.microsoft.com/playwright:v1.66.0-noble
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends xvfb fonts-liberation fonts-noto \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g pnpm@11.25.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json vitest.config.ts ./
COPY db/package.json db/
COPY worker/package.json worker/
# Tests and migrations need dev dependencies, so nothing is pruned. web/ is not installed here.
RUN pnpm install --frozen-lockfile --filter "@cvbot/worker..."
COPY db db
COPY worker worker
RUN pnpm --dir worker exec playwright install --with-deps chromium
# Non-root with Chromium's sandbox on (apply.ts/render.ts read CHROMIUM_SANDBOX; Playwright adds --no-sandbox otherwise).
RUN mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix && chown -R pwuser:pwuser /app
ENV NODE_ENV=production DISPLAY=:99 LIVE_VIEW_PORT=8081 CHROMIUM_SANDBOX=1
USER pwuser
EXPOSE 8081
ENTRYPOINT ["/app/worker/entrypoint.sh"]
