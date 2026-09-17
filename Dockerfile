# syntax=docker/dockerfile:1
# FoumN — apps/web production image (Next.js standalone output)
# Deploy target: Kranal — pick the region closest to Saudi Arabia users
# (KSA/Bahrain/UAE region if offered; otherwise the nearest ME/EU region),
# and keep TZ=Asia/Riyadh regardless of the hosting region.
# هدف النشر: Kranal — اختر أقرب منطقة استضافة لمستخدمي السعودية.

ARG NODE_VERSION=22

# ---- base: shared setup ----------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app

# ---- deps: install full workspace deps (with dev deps, for the build) -----
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/i18n/package.json packages/i18n/package.json
COPY packages/config/package.json packages/config/package.json
RUN pnpm install --frozen-lockfile

# ---- builder: prune to apps/web's slice of the workspace, then build ------
FROM base AS builder
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate && npm i -g turbo@2.10.13
COPY . .
COPY --from=deps /app/node_modules ./node_modules
RUN turbo prune @foumn/web --docker
RUN pnpm install --frozen-lockfile
RUN pnpm turbo run build --filter=@foumn/web

# ---- runner: minimal non-root runtime image --------------------------------
FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV TZ=Asia/Riyadh
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "apps/web/server.js"]
