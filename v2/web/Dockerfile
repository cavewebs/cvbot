# Build context is v2/ (docker build -f web/Dockerfile .).
FROM node:22-bookworm-slim AS build
RUN npm install -g pnpm@11.25.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json vitest.config.ts ./
COPY db/package.json db/
COPY worker/package.json worker/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile
COPY db db
COPY worker worker
COPY web web
# NEXT_PUBLIC_* is inlined into the client bundle at build time: set it as a Railway build variable.
ARG NEXT_PUBLIC_LIVE_VIEW_URL
ENV NEXT_PUBLIC_LIVE_VIEW_URL=$NEXT_PUBLIC_LIVE_VIEW_URL
# Build needs no secrets; the placeholder only keeps module-level reads from throwing.
RUN DATABASE_URL=postgres://build:build@localhost/build pnpm --dir web build

FROM node:22-bookworm-slim
RUN npm install -g pnpm@11.25.0
WORKDIR /app
# Whole workspace, dev deps included: the pre-deploy step runs drizzle-kit migrate from db/.
COPY --from=build --chown=node:node /app /app
# Tests and e2e are not needed at runtime.
RUN rm -rf /app/worker/test /app/web/test /app/web/e2e
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
WORKDIR /app/web
CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0"]
