# syntax=docker/dockerfile:1.7

# -----------------------------------------------------------------------------
# Intercept — Multi-stage Production Image (Next.js 16.5 Standalone + Worker)
# Spec #17 / ADR-0005 / ADR-0010
#
# Runtime-only URL & secret invariant:
#   NEVER pass NEXT_PUBLIC_WORKOS_REDIRECT_URI, NEXT_PUBLIC_APP_URL, or any
#   runtime secret via build ARGs. WORKOS_REDIRECT_URI, APP_URL, DATABASE_URL,
#   and API keys are injected strictly at container startup.
# -----------------------------------------------------------------------------

FROM node:26.15.1-trixie-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# Node 26 no longer bundles corepack; install pinned pnpm 12 explicitly in build stages only.
FROM base AS deps
RUN npm install -g pnpm@12.30.1 && npm cache clean --force
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* ./
RUN --mount=type=cache,id=intercept-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile

FROM base AS builder
RUN npm install -g pnpm@12.30.1 && npm cache clean --force
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=production
# Ensure optional static/worker directories exist so runner COPY stages stay deterministic
RUN mkdir -p /app/public /app/dist/worker /app/drizzle

# Build Next.js standalone server + shared pg-boss worker bundle (when present)
RUN pnpm build \
    && if node -e "const fs=require('node:fs'); const pkg=JSON.parse(fs.readFileSync('package.json','utf8')); process.exit(pkg.scripts && pkg.scripts['build:worker'] ? 0 : 1)"; then \
         pnpm build:worker; \
       fi

# -----------------------------------------------------------------------------
# Minimal non-root production runner shared by `app` and `worker` services
# -----------------------------------------------------------------------------
FROM node:26.15.1-trixie-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT="3000"

RUN groupadd --system --gid 1001 intercept \
    && useradd --system --uid 1001 --gid intercept --home-dir /app --shell /usr/sbin/nologin intercept

# Copy Next.js standalone server + static assets + public directory
COPY --from=builder --chown=intercept:intercept /app/public ./public
COPY --from=builder --chown=intercept:intercept /app/.next/standalone ./
COPY --from=builder --chown=intercept:intercept /app/.next/static ./.next/static

# Copy compiled worker entrypoint (`node dist/worker.js`) + Drizzle migrations
COPY --from=builder --chown=intercept:intercept /app/dist ./dist
COPY --from=builder --chown=intercept:intercept /app/drizzle ./drizzle

# Ensure writable Next.js runtime cache directory for non-root user
RUN mkdir -p /app/.next/cache && chown -R intercept:intercept /app/.next /app/dist

USER intercept

EXPOSE 3000

CMD ["node", "server.js"]
