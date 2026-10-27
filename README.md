# FoumN (فوم ان)

FoumN هي طبقة تشغيل التسليم بين الحجوزات (turnover operations) للشقق المفروشة اليومية في
السعودية (السوق الأول: المدينة المنورة). تقرأ تقويم حجوزات كل وحدة (Gathern / Airbnb iCal)،
وتحوّل كل تسجيل خروج إلى مهمة تنظيف موثّقة بالصور، وترسلها لشريك تنظيف مرخّص ثابت مع بديل
احتياطي، مع إمكانية إضافة كيت مستلزمات FoumN، وتصدر فاتورة واحدة شاملة الضريبة للمضيف،
وتسوّي مستحقات الشركاء أسبوعياً.

FoumN is the turnover operations layer for daily-rental apartments in Saudi Arabia (first
market: Al Madinah): calendar → photo-documented cleaning task → partner dispatch → one
VAT-inclusive invoice → weekly partner payouts. Four actors: host (مضيف), partner (شركة
شريكة), worker (عامل), ops (عمليات).

## خريطة المشروع (Monorepo Map)

```
apps/
  web/        @foumn/web      — Next.js app: route groups (host)(partner)(worker)(ops)
  landing/    @foumn/landing  — Next.js marketing / landing site
packages/
  core/       @foumn/core     — domain logic (ical, turnover, dispatch, sla, pricing)
  db/         @foumn/db       — drizzle schema + SQL (RLS, functions, triggers) + migrations
  ui/         @foumn/ui       — shared React components + design tokens
  i18n/       @foumn/i18n     — ar / en / ur message catalogs
  config/     @foumn/config   — shared tsconfig / eslint / tailwind presets
design/       — Google Stitch design intake
openspec/     — spec-driven change proposals (OpenSpec)
docs/         — product brief, ADRs, ops runbook
.claude/      — agents, skills, commands (Claude Code)
scripts/      — repo maintenance scripts (e.g. RTL logical-properties guard)
```

## البدء السريع (Quick Start)

```bash
npm i                    # install workspace dependencies
docker compose up -d db   # or: npm run db:up  (Postgres 17 + MinIO)
npm run db:push              # push drizzle schema to the local database
npm run db:seed              # seed local dev data
npm run dev                  # run all apps in dev mode (turbo)
```

## ما يعمل وأين (What Runs Where)

| App              | Package         | Port |
| ---------------- | --------------- | ---- |
| `apps/web`        | `@foumn/web`     | 3000 |
| `apps/landing`     | `@foumn/landing` | 3001 |

## المكدس التقني المثبّت (Pinned Stack)

| Package                | Version | Package             | Version  |
| ----------------------- | ------- | -------------------- | -------- |
| node                    | >=22.0.0 | npm                | 10.33.0  |
| next                    | 16.3.5  | react / react-dom     | 19.3.0   |
| typescript              | 5.9.3   | tsx                   | 4.23.13  |
| tailwindcss             | 4.3.3   | @tailwindcss/postcss  | 4.3.3    |
| drizzle-orm             | 0.45.2  | drizzle-kit           | 0.31.10  |
| postgres                | 3.4.9   | next-intl             | 4.14.5   |
| zod                     | 4.6.5   | react-hook-form       | 7.88.0   |
| vitest                  | 4.1.11  | @playwright/test      | 1.63.0   |
| serwist / @serwist/next | 9.5.12  | @supabase/supabase-js | 2.116.0  |
| @supabase/ssr           | 0.12.7  | —                     | —        |
| ical.js                 | 2.2.1   | turbo                 | 2.10.13  |
| eslint                  | 9.39.5  | typescript-eslint     | 8.70.0   |
| prettier                | 3.9.8   | lucide-react          | 1.47.0   |

Full pin table (incl. `class-variance-authority`, `clsx`, `tailwind-merge`, `radix-ui`, `sonner`,
`date-fns`, `@date-fns/tz`, `pino`, `nanoid`) is the source of truth in `CLAUDE.md`.

## أين توضع التصاميم؟ (Design Intake)

تصاميم Google Stitch توضع في مجلد [`design/`](./design) — راجع `design/README.md` للتقسيمات
حسب التطبيق/الدور/الشاشة، وكيف يقرأها الذكاء الاصطناعي عند تنفيذ الواجهات.

## أين توجد المواصفات؟ (Specs)

مواصفات التغييرات (spec-driven, OpenSpec) في [`openspec/`](./openspec).

## أين يوجد الوكلاء؟ (Agents)

وكلاء Claude Code المتخصصون في [`.claude/agents`](./.claude/agents).

## الوثائق (Documentation)

- [`CLAUDE.md`](./CLAUDE.md) — دليل العمل مع Claude Code على هذا الريبو
- [`AGENTS.md`](./AGENTS.md) — تعليمات العمل لكل وكيل (المرجع الوحيد؛ `CLAUDE.md` يستورده). فهرس الوكلاء: [`.claude/agents/INDEX.md`](./.claude/agents/INDEX.md)
- [`DESIGN.md`](./DESIGN.md) — نظام التصميم والعلامة (الألوان، الخطوط، RTL)
- [`PROGRESS.md`](./PROGRESS.md) — سجل التقدم بالمشروع
- [`LESSONS.md`](./LESSONS.md) — الدروس المستفادة أثناء البناء
- [`docs/`](./docs) — البريف المنتجي، قرارات التصميم (ADRs)، دليل التشغيل
