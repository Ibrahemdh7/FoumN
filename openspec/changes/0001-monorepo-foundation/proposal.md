# 0001 — Monorepo Foundation

## Why

FoumN needed a repository before it could have a product: a npm/Turborepo
monorepo with the app, the marketing site, and the shared packages laid out
per `openspec/project.md`'s directory map; the pinned dependency versions
actually installed and typechecking; the RLS-and-functions database layer
scaffolded against the corrected (self-hosted Supabase on Kranal) stack
decision; the design system, agent roster, and OpenSpec workflow in place
*before* twelve weeks of feature work start on top of them — not bolted on
partway through M1.

This change is that scaffold. It does not implement any product behaviour
(no iCal parsing, no dispatch algorithm, no billing) — see
`openspec/specs/*` for what "done" looks like for each capability, and
`PROGRESS.md`'s M1–M5 milestones for the build order that follows this
change.

## What this change includes

- The npm workspace: root `package.json`, `package.json "workspaces"`,
  `turbo.json`, `tsconfig.base.json`, ESLint/Prettier config (with the
  logical-CSS-properties rule enforced), `.editorconfig`, `.nvmrc`,
  `.npmrc`, `.env.example`, `.gitignore`.
- `apps/web` (`@foumn/web`) and `apps/landing` (`@foumn/landing`) — Next.js
  16 App Router skeletons, RTL/Arabic-first by default, with the four
  `apps/web` route groups (`(host)` `(partner)` `(worker)` `(ops)`)
  scaffolded.
- `packages/core`, `packages/db`, `packages/ui`, `packages/i18n`,
  `packages/config` — source-only internal packages (`exports` pointing at
  `.ts`, no build step), each with `typecheck`/`lint`/`test` scripts wired
  through Turbo.
- `packages/db` and `supabase/migrations/*.sql`: the initial RLS policy set,
  the `app.role`/`app.user_id`/`app.org_id` GUC mechanism and
  `current_app_user()` fallback, the task-transition and access-code-reveal
  functions, the turnover/inventory/billing triggers, and the notifications
  outbox — schema and policy shape, not yet exercised by real application
  logic.
- `infra/supabase/` and `supabase/config.toml`: the self-hosted Supabase
  Docker Compose stack (Kong, GoTrue, Storage, Postgres) and CLI config for
  local dev, per the founder's 2026-09-18 stack decision (see `design.md`).
- `design/`: the Google Stitch design intake structure (`00-inbox`, per-role
  directories, `_archive`, `_TEMPLATE`), the brand and design-token source
  of truth, and the design-to-code handoff checklist.
- `.claude/agents/`, `.claude/skills/`, `.claude/commands/`: the specialist
  agent roster (sourced and adapted from
  `github.com/msitarzewski/agency-agents`) and the Superpowers skill set,
  installed so feature work from M1 onward has the right specialist agent
  and the right skill for each task, plus a monitoring skill assignment.
- `CLAUDE.md`, `AGENTS.md`, `PROGRESS.md`, `LESSONS.md`, `DESIGN.md`,
  `README.md`: the root-level operating documents every future change and
  every future agent session reads first.
- `openspec/`: this OpenSpec setup — `project.md`, `AGENTS.md`, the eleven
  baseline capability specs under `specs/`, and this change itself as the
  first entry under `changes/`.
- `.github/workflows/ci.yml`, `Dockerfile`, `docker-compose.yml`: the CI
  skeleton and container build, ready to grow real test/lint/typecheck gates
  as features land.

## Impact

- **Enables** M1 (iCal sync + turnover engine) to start immediately against
  a real schema, a real workspace, and a real spec baseline, instead of
  spending part of Week 1 on scaffolding.
- **No behavioural risk**: nothing in this change is reachable by an end
  user yet (no deployed app), so there is nothing to roll back if a later
  change reshapes a package boundary.
- **Establishes the stack-supersession record**: this change is also where
  the founder's 2026-09-18 database/storage/auth decision (self-hosted
  Supabase on Kranal, replacing the original spec's Kranal-managed
  Postgres/S3) is formally recorded — see `design.md` — so every later
  change and every spec inherits it from one documented place rather than
  each one re-explaining the override.
- **Sets conventions that are expensive to change later**: package scope
  (`@foumn/*`), source-only internal packages, the RLS-as-isolation-boundary
  rule, and CSS logical properties are all load-bearing decisions this
  change makes once, that every subsequent change depends on.
