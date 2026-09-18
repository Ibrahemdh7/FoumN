# Design — 0001 Monorepo Foundation

This records the architectural and tooling decisions this scaffolding change
makes, and why — the detail that deliberately does not belong in a
`spec.md` (specs describe externally observable behaviour; this describes
the mechanism and the tradeoff behind it).

## 1. Next.js monolith over self-hosted Supabase's full stack

**Decision:** one Next.js application (`apps/web`) as the API surface
(Route Handlers / Server Actions), talking to Postgres directly via Drizzle
under RLS — not fronting the database with Supabase's PostgREST, and not
relying on Supabase Realtime for live updates.

**Why:** the product spec's own System Design section (07) reasoned through
this explicitly: Kranal supports Docker, so self-hosting the full Supabase
stack (Kong, GoTrue, PostgREST, Realtime, Storage, and more — roughly ten
services) is *possible*, but it is ten services for a two-person team to
operate with no managed backups and no managed upgrades. A single Next.js
application over managed-in-shape Postgres gives the same core properties
this product actually needs — RLS, SQL functions, triggers — with a much
smaller operational surface. What we give up (Realtime, PostgREST as a
generic API) is replaced with light polling (every 30 seconds on the host
portal, per `openspec/specs/host-portal/spec.md`) and an ordinary typed API
layer, both of which this team can debug without new operational expertise.

**What changed on 2026-09-18, and what didn't:** the founder's later
decision keeps this monolith-as-API-surface architecture, but changes *which
Postgres* it talks to — self-hosted Supabase (for Auth/GoTrue and Storage,
which this team wanted for OTP-hook flexibility and S3-compatible storage
without a separate S3 relationship) instead of Kranal's own managed
Postgres/S3. This reintroduces some of the operational services the original
reasoning tried to avoid (GoTrue, Storage), but not all of them (no Kong
API gateway fronting the app, no PostgREST, no Realtime) — the app still
talks to Postgres directly via Drizzle, not through PostgREST. The
operational risk this reintroduces — self-managed backups, PITR, and
upgrades — is treated as a first-class, named risk (see
`openspec/project.md`'s stack note and `PROGRESS.md`'s M5 gate), not
absorbed silently.

**Alternative considered and rejected:** fronting the database with
Supabase's PostgREST/Realtime and treating the Next.js app as a thinner
client. Rejected because it would mean maintaining Kong and Realtime in
addition to GoTrue and Storage, for capabilities (generic REST access,
live subscriptions) this product doesn't need — light polling and a typed
API layer cover every UI update path in the MVP.

## 2. TypeScript 5.9 (pinned exact) over TypeScript 7

**Decision:** `typescript: 5.9.3`, pinned exact, not a newer major.

**Why:** the entire toolchain this monorepo depends on — Next.js 16.3.5,
ESLint 9 + typescript-eslint 8.70.0, Vitest 4, drizzle-kit 0.31.10 — was
verified compatible against 5.9.x at the time this scaffold was built.
Adopting a newer major the moment it exists trades a verified, reproducible
toolchain for an unverified one, for a project whose actual risk (turnover
operations for real bookings, real money, real physical access codes) has
nothing to do with which TypeScript minor is in use. `typescript` and
`turbo` are the two dependencies pinned *exact* rather than caret precisely
because a transitive bump in either has repo-wide blast radius (every
package's typecheck, every Turbo task graph) — see `openspec/project.md`'s
pinned-version table. A future change to a newer TypeScript major is
welcome, but it is its own change, with its own compatibility verification
across the whole workspace, not a side effect of an unrelated feature PR.

## 3. Source-only internal packages, no build step

**Decision:** `packages/{core,db,ui,i18n,config}` each export straight from
`.ts` (`"exports": {".": "./src/index.ts", "./*": "./src/*.ts"}`), and
`apps/web`/`apps/landing` list them in `transpilePackages` rather than
consuming a compiled `dist/`.

**Why:** with five internal packages and two consuming apps, a build step
per package would mean every change to `packages/core` requires a rebuild
before `apps/web` sees it — friction with no payoff, since nothing outside
this monorepo ever imports these packages (they are `"private": true`).
Next.js's `transpilePackages` already compiles workspace TypeScript on the
fly for the app build; letting it do that for `.ts` source directly removes
an entire class of "I edited the package but forgot to rebuild it" bugs,
at the cost of a very slightly slower `next build` (acceptable at this
repo's size).

**Alternative considered and rejected:** each internal package builds to
`dist/` with its own `tsup`/`tsc` step (matching how `@foumn/core` etc.
would look if they were ever published externally). Rejected for now
because publishing them externally is not a goal, and the build-step
overhead has no corresponding benefit inside a single Turbo-orchestrated
monorepo.

## 4. RLS as the isolation boundary, not application code

**Decision:** every role-scoped table gets a Postgres RLS policy per role
(`host_owner`, `partner_admin`, `worker`, `ops`); every API request opens
its database transaction under the caller's verified identity via `SET
LOCAL app.role/app.user_id/app.org_id`, with `current_app_user()` falling
back to Supabase's `auth.uid()` for calls that arrive already
JWT-verified. State-changing writes go through SQL functions
(`SECURITY DEFINER` where the function itself needs to see past what the
caller's own RLS would allow it to see — e.g. revealing an access code),
never a client-issued `UPDATE`.

**Why:** the product spec (07, "العزل بـ RLS لا بالكود") is explicit about
the failure mode this avoids: an isolation rule enforced in application
code has to be re-checked at every single call site, forever, by every
future contributor, and it only takes one forgotten check to leak one
organization's booking into another's view. A database-level policy applies
identically no matter which route handler, background job, or future
integration issues the query — there is no code path that "forgets."
Combined with the governed-write rule (no direct `UPDATE` on task status or
price; RPC functions validate the prior state and log to `task_events`),
this makes the database itself — not the Next.js app — the actual
enforcement boundary for both authorization and business-rule legality.
pgTAP tests this directly in CI: for every RLS policy, and for every
state transition, an *illegal* attempt is expected to fail as a passing
test, not just a legal one to succeed.

**Consequence for every later change:** a new table with role-scoped data
is not "done" without its RLS policies and pgTAP coverage for all four
roles (see the Definition of Done in `openspec/project.md`); a new
state-changing operation is not "done" as a client-side mutation — it needs
a SQL function.
