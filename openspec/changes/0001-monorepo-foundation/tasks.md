# Tasks — 0001 Monorepo Foundation

## Workspace & tooling

- [x] Root `package.json`, `package.json "workspaces"`, `turbo.json`,
      `tsconfig.base.json`
- [x] ESLint flat config with the logical-CSS-properties rule,
      `.prettierrc.json`, `scripts/check-logical-properties.sh`
- [x] `.editorconfig`, `.nvmrc`, `.npmrc`, `.env.example` (placeholders only,
      no real credentials), `.gitignore`
- [x] `Dockerfile`, `docker-compose.yml`
- [x] `.github/workflows/ci.yml` (skeleton — real lint/typecheck/test/pgTAP
      gates land with M1)
- [ ] `npm install` run once at the orchestrator level and lockfile
      committed (explicitly out of scope for any single build agent per
      `CONTRACT.md` — orchestrator-owned)

## Apps

- [x] `apps/web` (`@foumn/web`) — Next.js 16 App Router skeleton,
      `[locale]` routing, route groups `(host)` `(partner)` `(worker)`
      `(ops)`, `login`, `api/{auth,cron,uploads,webhooks}` route handler
      stubs, Serwist service worker entry
- [x] `apps/landing` (`@foumn/landing`) — Next.js marketing site skeleton
- [ ] Real page content and data-fetching for any `apps/web` route group
      (M2–M4 — this change is scaffolding only)

## Packages (source-only, `@foumn/*`)

- [x] `packages/core` — `ical/`, `turnover/`, `dispatch/`, `pricing/`,
      `state/`, `time/` module directories created with typed stubs;
      real algorithms land per-capability in later changes
- [x] `packages/db` — Drizzle schema, `client.ts`, `seed.ts`,
      `drizzle.config.ts`, SQL migration set under `sql/` mirrored into
      `supabase/migrations/`
- [x] `packages/ui` — shared components, design tokens, styles scaffold
- [x] `packages/i18n` — `ar`/`en`/`ur` message catalog structure
- [x] `packages/config` — shared tsconfig/eslint/tailwind preset
- [x] Every internal package's `package.json` uses `exports` pointing at
      `.ts` (no build step) and `"workspace:*"` for internal deps

## Database & self-hosted Supabase

- [x] `supabase/migrations/*.sql`: extensions, roles & helper functions
      (`current_app_user()` with `auth.uid()` fallback), RLS policies,
      task-transition functions, access-code-reveal function, turnover-engine
      triggers, inventory & billing triggers, notifications outbox,
      pg_cron schedules
- [x] `supabase/config.toml` for local `supabase start`
- [x] `infra/supabase/docker-compose.yml` + `infra/supabase/kong/` for the
      self-hosted stack on Kranal (Saudi Arabia 1)
- [x] `packages/db/tests/pgtap/` scaffold for the pgTAP suite (policies and
      transitions asserted per-capability as each one is implemented)
- [ ] Real backup/PITR procedure documented and *tested* (Week-0 blocker /
      M5 gate per `PROGRESS.md` — explicitly not part of this scaffolding
      change)

## Design system & Stitch intake

- [x] `design/tokens/foumn-tokens.json` — brand colors, status colors,
      fonts, motion rules as the single source of truth
- [x] `design/brand/` — logo assets directory + README
- [x] `design/stitch/{00-inbox,host,partner,worker,ops,landing,
      shared-components,_TEMPLATE,_archive}` — clearly partitioned intake
      structure for Google Stitch screen designs, so a designer drops
      screens into the right role folder and an AI agent knows exactly
      where to look for approved designs to implement against
- [x] `design/handoff/CHECKLIST.md` + `design/handoff/README.md` — the
      Stitch → code handoff process
- [x] `DESIGN.md` at repo root — the condensed design system reference

## Agents, skills, and OpenSpec

- [x] `.claude/agents/{business,design,engineering,ops,product,quality,
      security}/` — specialist agents sourced and adapted from
      `github.com/msitarzewski/agency-agents`, mapped to FoumN's domains
      (payments/billing engineer, identity/access engineer, i18n engineer,
      privacy engineer, database reliability engineer, etc.)
- [x] `.claude/skills/` — Superpowers skill set installed (brainstorming,
      TDD, systematic debugging, writing/executing plans, subagent-driven
      development, git worktrees, and others)
- [x] A monitoring/oversight skill assignment recorded for ongoing build
      supervision (see `.claude/agents/` and `.claude/commands/` for the
      specific agent and skill wired to this role)
- [x] `openspec/project.md`, `openspec/AGENTS.md`
- [x] `openspec/specs/` — eleven baseline capability specs: `calendar-sync`,
      `turnover-generation`, `dispatch`, `task-execution`, `host-portal`,
      `partner-portal`, `billing-and-vat`, `kits-and-inventory`,
      `notifications`, `ops-console`, `access-security`
- [x] `openspec/changes/README.md` — archive convention
- [x] `openspec/changes/0001-monorepo-foundation/` — this change itself

## Root documentation

- [x] `README.md` — local setup and repo orientation
- [x] `CLAUDE.md` — non-negotiable working rules for AI assistants in this
      repo
- [x] `AGENTS.md` — repo-root agent operating notes (distinct from
      `openspec/AGENTS.md`, which is the OpenSpec workflow specifically)
- [x] `PROGRESS.md` — the five-milestone (M1–M5) live status board
- [x] `LESSONS.md` — running log of decisions and mistakes worth not
      repeating
- [x] `docs/product/` — brief, MVP scope, pricing, competitive notes, and
      the source document reference
- [x] `docs/architecture/` — overview, data model, task lifecycle,
      windows/SLA, security & compliance, edge cases
- [ ] `docs/decisions/` — ADR directory created but individual ADRs land as
      each decision is actually made (Week-0 blockers in `PROGRESS.md`)
- [ ] `docs/operations/` — ops runbook content lands with M2 (ops console
      build), directory scaffolded now

## Not part of this change (tracked in `PROGRESS.md`, M1–M5)

- [ ] Any working business logic: iCal parsing against real feeds, the
      turnover engine, dispatch, worker PWA execution flow, billing, weekly
      payouts, notifications delivery
- [ ] The Playwright golden-path scenario passing in CI
- [ ] Any Google Stitch screen actually implemented in `apps/web`
