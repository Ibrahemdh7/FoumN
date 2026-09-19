# @foumn/landing

FoumN's public marketing site — the flagship page hosts, partners and
investors see first. Single static page, Arabic/RTL only for the pilot,
with one API route for waitlist signups.

## Run it

From the repo root (this app is part of the npm workspace, so `npm
install` at the root installs it too):

```bash
npm install                       # once, at the repo root
npm run dev --workspace=@foumn/landing   # http://localhost:3001
```

Other useful commands, also run with `--filter @foumn/landing` (or `cd
apps/landing` first):

```bash
npm run build        # production build
npm start         # serve the production build (port 3001)
npm run typecheck
npm run lint
npm run test          # vitest — waitlist schema, content/icon registry, hero timeline
```

## Where to change copy

**Almost everything you'd want to edit is in one file:**
[`src/content/ar.ts`](./src/content/ar.ts). Headings, body copy, pricing
numbers, FAQ questions/answers, form labels, footer links — it's all typed
plain-object exports there, grouped by section (`hero`, `problem`,
`howItWorks`, `pricing`, `faq`, ...). Section components
(`src/components/*.tsx`) only import from `@/content` and render; they
don't contain copy themselves, so editing text never means touching JSX.

To add English later: create `src/content/en.ts` with the exact same
exported shape as `ar.ts`, then swap the re-export in
`src/content/index.ts` for a per-locale lookup (this likely means moving
`app/page.tsx` under `app/[locale]/`, the same pattern `apps/web` already
uses — see its `app/[locale]/layout.tsx`). No section component needs to
change for this.

Brand colours/fonts are **not** set here — they come from the shared
`@foumn/ui` tokens (`@foumn/ui/styles/tokens.css`, imported once in
`app/globals.css`). Don't hardcode hex colours in a component; use the
Tailwind tokens (`bg-accent`, `text-ink`, `border-line`, etc.) so this app
stays visually identical to `apps/web` and to future Google Stitch designs
dropped into `/design`.

## Structure

```
app/
  layout.tsx          — <html lang="ar" dir="rtl">, fonts, metadata/OG, favicon (icon.svg)
  page.tsx             — assembles every section, in order
  globals.css          — imports Tailwind + @foumn/ui tokens, focus ring, scroll-margin
  icon.svg              — static favicon (kept in sync with src/components/Logo.tsx by hand)
  api/waitlist/route.ts — POST handler for the waitlist form (see below)
src/
  components/           — one component per landing section (Hero, Pricing, Faq, ...)
  components/ui/        — landing primitives: SectionHeading, IconTile, Reveal (motion), Backdrop (Glow/Dots/GridLines/BorderBeam), DeviceFrame, MotionProvider
  components/illustrations/ — inline SVG scenes drawn from --fn-* tokens (problem scenes, rooms, buildings/van, plans/kit, shield, city pin)
  content/ar.ts          — all Arabic copy (see above); items reference icons by name
  content/icons.ts       — Phosphor (duotone, /ssr entry) registry; landing-content.test.ts asserts every name resolves
  lib/hero-timeline.ts   — the hero mockup state sequence (pinned to @foumn/ui STATUS_BADGE_MAP by test)
  lib/waitlist-schema.ts — zod schema shared by the form and the API route
```

## Waitlist form → `/api/waitlist`

`src/components/WaitlistForm.tsx` posts `{ name, phone, city, units, role }`
(validated client-side with the same zod schema as the server) to
`POST /api/waitlist`. The route handler (`app/api/waitlist/route.ts`)
validates again server-side, then:

1. `console.log`s the signup, and
2. appends it as one JSON line to `.data/waitlist.jsonl` (created on first
   write; the whole `.data/` directory is gitignored — see
   `apps/landing/.gitignore`).

This is intentionally a placeholder — see the `TODO(M1)` comment at the top
of `route.ts`: it should become an insert into a real `waitlist_signups`
table (Postgres via Supabase, per `CONTRACT.md`'s 2026-09-17 stack change)
once `@foumn/db` exposes one. `apps/landing` has no dependency on
`@foumn/db` today by design (it's a static marketing site); wiring it up
is left to whoever owns that migration.

## A note on the "data residency" trust copy

`CONTRACT.md`'s stack-change note (2026-09-17) supersedes the product
spec's claim that all data stays inside Saudi Arabia (Kranal → Supabase,
which has no KSA/ME region yet). Because of that, this page's trust strip
and the "أين تُحفظ بياناتي؟" FAQ answer (`src/content/ar.ts`) deliberately
do **not** promise in-Kingdom storage — they reference PDPL compliance
instead. Update that copy once the Week 0 hosting-region decision lands
(see `CONTRACT.md` / `docs/operations/01-week-zero.md`), rather than
restoring the original "بيانات داخل السعودية" line.
