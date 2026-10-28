# FoumN — Project Context for OpenSpec

This file orients an AI assistant (or a new engineer) working on FoumN under
`openspec/`. It is the project-level context that every spec and change proposal
assumes as background. Do not repeat this content inside individual specs —
reference it.

## What FoumN is

FoumN (فوم ان) is the **turnover operations layer** for daily-rental apartments
in Saudi Arabia (first market: Al Madinah, two adjacent districts). It reads
each unit's booking calendar (Gathern / Airbnb via iCal), turns every
checkout into a photo-documented cleaning task, dispatches it to a **fixed
primary partner** (a licensed cleaning company) with a backup, optionally
attaches a **FoumN consumables kit**, issues one VAT-inclusive invoice to the
host, and settles partner payouts weekly.

Goal: a coherent, working MVP in 12 weeks (five milestones, M1–M5), then a
pilot with 2 partners, 8 hosts, 20 units across two adjacent districts.

## The four actors

| Actor | Arabic | Role slug | What they do |
|---|---|---|---|
| Host | مضيف | `host_owner` | Owns one or more units, connects calendars, sees today's coverage, reviews reports, disputes when needed |
| Partner | شركة شريكة | `partner_admin` | A licensed cleaning company (network) or a host's own private cleaner/company; accepts offers, assigns workers, manages kit inventory, receives weekly payouts |
| Worker | عامل | `worker` | Executes turnover tasks on-site: en-route, arrived, checklist, photos, linen, kit, issue reporting |
| Ops | عمليات | `ops` | FoumN's internal operations role: SLA monitoring, escalation, dispute resolution, manual overrides, audit |

A person can hold more than one role (e.g. a host who is also a partner via
`memberships`), so roles are assigned per membership, not per user.

## Tech stack (pinned versions)

Versions are pinned exactly as below. Use caret ranges (`^`) for dependencies
except `typescript` and `turbo`, which are pinned exact. Never write `latest`
or `*` in a package.json, and never invent a version not in this table.

| Layer | Package | Version |
|---|---|---|
| Runtime | node | `>=22.0.0` |
| Package manager | npm | `10.33.0` |
| Framework | next | `16.3.5` |
| | react / react-dom | `19.3.0` |
| | @types/react / @types/react-dom | `19.3.0` |
| | @types/node | `26.6.1` |
| Language | typescript | `5.9.3` (exact) |
| | tsx | `4.23.13` |
| Styling | tailwindcss | `4.3.3` |
| | @tailwindcss/postcss | `4.3.3` |
| Data | drizzle-orm | `0.45.2` |
| | drizzle-kit | `0.31.10` |
| | postgres | `3.4.9` |
| i18n / forms | next-intl | `4.14.5` |
| | zod | `4.6.5` |
| | react-hook-form | `7.88.0` |
| Testing | vitest | `4.1.11` |
| | @playwright/test | `1.63.0` |
| | pgTAP | via Postgres extension, CI only |
| PWA | serwist / @serwist/next | `9.5.12` |
| Backend services | @supabase/supabase-js | `2.x` |
| | @supabase/ssr | `0.x` (resolved at install) |
| | ical.js | `2.2.1` |
| Monorepo | turbo | `2.10.13` (exact) |
| Lint/format | eslint | `9.39.5` |
| | typescript-eslint | `8.70.0` |
| | eslint-config-next | `16.3.5` |
| | prettier | `3.9.8` |
| UI | lucide-react | `1.47.0` |
| | class-variance-authority | `0.7.1` |
| | clsx | `2.1.1` |
| | tailwind-merge | `3.7.0` |
| | radix-ui | `1.6.7` |
| | sonner | `2.0.8` |
| Dates | date-fns | `4.4.0` |
| | @date-fns/tz | `1.5.0` |
| Misc | pino | `10.3.1` |
| | nanoid | `6.0.1` |

### Infrastructure (superseded from the original product spec — binding)

The product spec (section 07, "لماذا monolith خاص على كرانل") originally chose a
Kranal-managed Postgres/S3 monolith specifically to avoid running Supabase's
~10 services ourselves. That decision was **overridden by the founder on
2026-09-18**:

- **App hosting:** Kranal (Next.js monolith in Docker), unchanged.
- **Database:** Supabase Postgres on **CranL BaaS** — fully managed by CranL
  inside the Kingdom (backups and upgrades are CranL's, assumption A10), region
  Saudi Arabia 1 — not Kranal's own app-level Postgres. (The 2026-09-18 wording
  "self-hosted on Kranal" was superseded by the BaaS decision; see `AGENTS.md`.)
- **Object storage:** Supabase Storage — not raw S3.
- **Scheduled jobs:** `pg_cron` + `pg_net` on Supabase, calling the same
  `/api/cron/*` route handlers over HTTP with a `CRON_SECRET` — not Kranal
  Schedules.
- **Auth:** Supabase Auth (GoTrue) on CranL BaaS, Saudi Arabia 1 — not
  better-auth. Phone OTP is routed through GoTrue's Send SMS Hook to a local
  Saudi SMS gateway (Unifonic / Msegat), never a foreign SMS provider.
- **RLS:** the 81 existing policies and the `app.role` / `app.user_id` /
  `app.org_id` GUCs are unchanged in shape; `current_app_user()` falls back to
  `auth.uid()` when the GUC is unset, so PostgREST/supabase-js callers are
  covered too.
- **Local dev:** Supabase CLI (`supabase start`), not a bare postgres
  container.

Because we run the Supabase stack ourselves rather than using Supabase's
managed cloud, **backups, PITR, and upgrades are our own operational
responsibility** — never describe them as "managed" in any spec or design
doc. Data residency (assumption A10: app, database, and photos all stay in
Saudi Arabia 1) still holds; see `openspec/changes/0001-monorepo-foundation/design.md`
for the full rationale of this stack choice.

## Conventions (non-negotiable — every spec, change, and implementation follows these)

1. **Arabic-first, RTL-first.** Default locale `ar`, default `dir="rtl"`. The
   worker app additionally supports English and Urdu (naskh script, not
   nastaliq) as a translation layer over the same components. Host and
   partner UIs are Arabic-only in the MVP.
2. **CSS logical properties only.** `ms-*` `me-*` `ps-*` `pe-*` `start-*`
   `end-*` — never `ml-*` `mr-*` `pl-*` `pr-*` `left-*` `right-*` or
   `text-align: left/right`. Enforced by an ESLint rule
   (`scripts/check-logical-properties.sh` backs this up in CI).
3. **Money in halalas, VAT-inclusive.** Every amount is an integer number of
   halalas (1 SAR = 100 halalas). VAT is 15%, always computed *inside* the
   displayed price — never added on top at checkout.
4. **Asia/Riyadh for every business-window calculation.** Any window, slack,
   or SLA deadline computation goes through the shared Riyadh-timezone
   helpers in `packages/core` (`time/riyadh.ts`, `time/sla-calendar.ts`) —
   never a one-off timezone calculation. The SLA calendar excludes Friday
   11:30–13:30, prayer times, and shifts default hours in Ramadan.
5. **No guest data, ever.** No guest name, phone, or email is stored. The
   iCal `DESCRIPTION` field (which Airbnb populates with a booking link and
   the last 4 digits of a phone number) is stored only as a hash.
6. **Writes go through database functions, never direct UPDATE.** Task status
   or price changes never happen via a client-issued `UPDATE`. All state
   transitions are RPC functions in `packages/db/sql` that validate the prior
   state and append to `task_events` (an append-only ledger that also drives
   the SLA board and audit trail). RLS policies block direct client
   `UPDATE`/`DELETE` on governed columns; pgTAP proves illegal transitions
   fail.
7. **RLS is the isolation boundary, not application code.** Every table has a
   policy per role (`host_owner`, `partner_admin`, `worker`, `ops`). Every
   request opens its transaction under the caller's identity (`SET LOCAL
   app.role / app.user_id / app.org_id`, with `auth.uid()` as a fallback for
   Supabase-native callers) so policies apply no matter which code path
   issued the query. There is no code path that "forgets" to check.
8. **Code and identifiers in English; user-facing strings in Arabic** via the
   `@foumn/i18n` message catalogs (`ar`, `en`, `ur`).

## Canonical domain vocabulary

Use these exact names everywhere — in specs, schema, code, and UI copy keys.

- **Task statuses:** `scheduled | offered | accepted | en_route | in_progress
  | completed | verified | billed`, plus side states `escalated | cancelled |
  disputed`, and the boolean flag `pending_upload`.
- **Task kinds:** `turnover | deep | reclean | manual`.
- **Access modes:** `reception | lockbox | smart_lock | handover`.
- **Linen modes:** `host_stock | partner_laundry | none`.
- **Unit types:** `studio | 1br | 2br | 3br`.
- **Partner types:** `network | private`.
- **Roles:** `host_owner | partner_admin | worker | ops`.
- **Photo phases:** `before | after | issue | kit | linen`.

## Directory map

```
/home/user/FoumN
├── package.json  package.json "workspaces"  turbo.json  tsconfig.base.json
├── eslint.config.mjs  .prettierrc.json  .gitignore  .npmrc  .nvmrc  .env.example
├── Dockerfile  docker-compose.yml  README.md
├── CLAUDE.md  AGENTS.md  PROGRESS.md  LESSONS.md  DESIGN.md
├── .github/workflows/ci.yml
├── .claude/{agents,skills,commands,settings.json}
├── openspec/{config.yaml,project.md,WORKFLOW.md,specs/,changes/}   ← this directory
├── apps/
│   ├── web/        @foumn/web      — Next.js app, route groups (host)(partner)(worker)(ops)
│   └── landing/    @foumn/landing  — Next.js marketing site
├── packages/
│   ├── core/       @foumn/core     — pure domain logic (ical, turnover, dispatch, sla, pricing)
│   ├── db/         @foumn/db       — drizzle schema + SQL (RLS, functions, triggers) + migrations
│   ├── ui/         @foumn/ui       — shared React components + design tokens
│   ├── i18n/       @foumn/i18n     — ar / en / ur message catalogs
│   └── config/     @foumn/config   — shared tsconfig / eslint / tailwind presets
├── design/         — Google Stitch design intake + brand + tokens + handoff
├── supabase/        — Supabase CLI config + `migrations/` GENERATED from packages/db/sql (CI fails on drift — never hand-edit;
│                      packages/db/sql is the source of truth for RLS/functions/triggers)
├── infra/supabase/  — Compose/Kong/backup configs from the earlier self-hosting plan (production is CranL BaaS)
├── docs/            — product brief, ADRs, ops runbook
└── scripts/
```

Package naming: scope `@foumn/*`. All workspace deps use `"workspace:*"`.
Internal packages (`core`, `db`, `ui`, `i18n`, `config`) are **source-only** —
no build step; their `exports` point straight at `.ts` files, and
`apps/web`/`apps/landing` list them in `transpilePackages`.

## How to run tests

```bash
npm run test                          # turbo: runs `test` in every package (vitest)
npm run test --workspace=@foumn/core     # unit tests: iCal parser, turnover window/slack, dispatch ordering
npm run test --workspace=@foumn/db       # vitest unit tests for the db package
npm run test:rls --workspace=@foumn/db   # pgTAP suite as the non-owner role foumn_app (DIRECT_URL or DATABASE_URL)
npm run test:e2e --workspace=@foumn/web  # Playwright golden-path scenario (from M2 onward, gated in CI)
npm run lint                          # turbo: eslint . in every package (includes the logical-properties rule)
npm run typecheck                     # turbo: tsc --noEmit in every package
```

Local database: `supabase start` (Supabase CLI) brings up Postgres + Auth +
Storage locally; migrations live in `supabase/migrations/*.sql` and are
applied in filename order. pgTAP runs in CI against a disposable Postgres
container, and via `test:rls` against the live CranL BaaS instance as the
non-owner role `foumn_app` (never as the owner — the owner bypasses RLS, so
every isolation assertion would pass vacuously).

## Definition of done

A feature is not done — and a change (see `openspec/WORKFLOW.md`) is not ready
to archive — until:

1. The relevant Vitest unit tests pass (iCal parsing, window/slack math,
   dispatch ordering, pricing) and pgTAP covers every RLS policy touched and
   every new/changed state transition (illegal transitions must fail).
2. If the change touches the task lifecycle end-to-end, the Playwright golden
   path (host connects a calendar → task generated → partner accepts and
   assigns → en-route → worker executes with photos from a mobile viewport →
   verified → invoiced → payout) still passes in CI.
3. Every screen touched has been reviewed in Arabic RTL; any worker-app
   screen touched has also been reviewed in English and Urdu.
4. No `ml-*`/`mr-*`/`pl-*`/`pr-*`/`left-*`/`right-*` was introduced
   (`scripts/check-logical-properties.sh` and the ESLint rule both pass).
5. No guest data was persisted; any new iCal field handling stores only
   hashes.
6. Any new write path goes through a database function, never a direct
   client `UPDATE`/`DELETE`, and RLS policies exist for all four roles on any
   new table.
7. `PROGRESS.md` is updated (a milestone checkbox ticked, or a line added to
   its changelog) — no merge without updating it.
8. Anything learned the hard way is recorded in `LESSONS.md`, not silently
   fixed and forgotten.
