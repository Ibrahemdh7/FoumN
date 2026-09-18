---
name: foumn-arabic-ui
description: Use when writing or reviewing any UI code in apps/web or apps/landing — component markup, Tailwind classes, hand-written CSS, date/number formatting, or font usage. Covers logical CSS properties, dir handling, Arabic-Indic vs Western numerals, the three brand fonts, and the most common RTL mistakes with a before/after code example for each.
---

# FoumN Arabic / RTL UI

FoumN ships Arabic-first, RTL-default (`CONTRACT.md` rule 4). This skill is
the concrete "how" — the exact properties, the exact mistakes to check for,
and a before/after for each. Read this before writing any JSX/CSS in
`apps/web` or `apps/landing`, and use it as a review checklist on any PR
that touches UI.

## The one rule everything else follows from

Never write a CSS property, Tailwind class, or inline style that hardcodes
a physical direction (`left`, `right`, `margin-left`, `padding-right`, `ml-*`,
`mr-*`, `pl-*`, `pr-*`). Always write the **logical** equivalent, which
flips automatically with `dir="rtl"` vs `dir="ltr"`:

| Physical (never) | Logical (always) |
|---|---|
| `margin-left` | `margin-inline-start` |
| `margin-right` | `margin-inline-end` |
| `padding-left` | `padding-inline-start` |
| `padding-right` | `padding-inline-end` |
| `left: 0` | `inset-inline-start: 0` |
| `right: 0` | `inset-inline-end: 0` |
| `border-right` | `border-inline-end` |
| `text-align: left` | `text-align: start` |
| Tailwind `ml-4` | Tailwind `ms-4` |
| Tailwind `mr-4` | Tailwind `me-4` |
| Tailwind `pl-4` | Tailwind `ps-4` |
| Tailwind `pr-4` | Tailwind `pe-4` |
| Tailwind `left-0` | Tailwind `start-0` |
| Tailwind `right-0` | Tailwind `end-0` |

`design/handoff/CHECKLIST.md` §1 and `foumn-watchtower`'s drift scan both
enforce this — a physical-direction hit is treated as a build-blocking
finding, not a style nit.

## `dir` handling

- `apps/web` and `apps/landing` set `<html dir={locale === 'ar' ? 'rtl' :
  'ltr'} lang={locale}>` at the root layout for the active `next-intl`
  locale — never hardcode `dir="rtl"` on a leaf component; it's a document-
  level attribute, inherited by every descendant automatically through
  logical properties.
- Never write a component that branches its own layout logic on
  `locale === 'ar'` to manually mirror spacing — if you find yourself
  writing `locale === 'ar' ? 'ml-4' : 'mr-4'`, that's the exact bug this
  skill exists to prevent. Use the logical property once; it mirrors for
  free.
- Directional icons (back/forward chevrons, arrows) are the one real
  exception that needs explicit handling — an arrow's *meaning* ("forward")
  flips with direction even though its logical position doesn't need a
  branch. Use an icon component that mirrors with `transform: scaleX(-1)`
  gated on `dir`, or pick icon variants that are pre-mirrored — don't ship
  a "next" arrow that visually points backward in RTL.

### Before / after — icon mirroring

```tsx
// ❌ Before — arrow always points the same visual direction regardless of dir
<ChevronRightIcon className="size-5" />

// ✅ After — logical "forward" that mirrors with the document's dir
<ChevronRightIcon className="size-5 rtl:-scale-x-100" />
```

## Numerals

Saudi convention for FoumN: **Arabic numerals in the Arabic-Indic form are
NOT used for prices/dates in the ar locale** — Saudi digital products
overwhelmingly display **Western (0–9) numerals** even in Arabic text
(this matches `design/handoff/CHECKLIST.md` §5's "الأرقام والتواريخ بصيغة
سعودية" — Saudi format means Western digits, Gregorian dates by default,
15% VAT shown as `15%` not `١٥٪`). Never let a browser/OS default silently
switch to Eastern Arabic-Indic digits (`١٢٣`) inside a sentence — this
reads as a foreign/Egyptian convention to a Saudi user, not as more
"correctly Arabic."

### Before / after — number formatting

```tsx
// ❌ Before — Intl defaults can silently emit Eastern Arabic-Indic digits
// for the "ar" locale depending on the runtime's ICU data
new Intl.NumberFormat("ar").format(1250) // → "١٬٢٥٠" (unwanted here)

// ✅ After — force Western digits explicitly, Riyadh timezone for dates
new Intl.NumberFormat("ar-SA-u-nu-latn").format(1250) // → "1,250"
new Intl.DateTimeFormat("ar-SA-u-nu-latn", { timeZone: "Asia/Riyadh" })
  .format(date)
```

Money is stored VAT-inclusive in halalas (integer) per `CONTRACT.md` — format
for display by dividing by 100 and always showing 2 decimals, e.g. `12.50
ر.س`, never a bare halalas integer in UI.

## The three fonts

| Font | Use | CSS var |
|---|---|---|
| **IBM Plex Sans Arabic** | UI body text, ar + Latin | `--fn-font-sans` |
| **Readex Pro** | Display/headings | `--fn-font-display` |
| **Noto Naskh Arabic** | Urdu — naskh, **never nastaliq** | `--fn-font-naskh` |
| **IBM Plex Mono** | Code, numbers in tabular contexts | `--fn-font-mono` |

Load fonts via `next/font` in each app's root layout, which defines the
`--font-ibm-plex-sans-arabic` etc. variables that `packages/ui/src/styles/
tokens.css` maps onto `--fn-font-*` — never `@import` a font from a CDN
`<link>` and never hand-pick a system-font fallback that skips this chain.

### Before / after — Urdu font

```tsx
// ❌ Before — default sans applied to Urdu text clips/misrenders diacritics,
// and most default "Arabic" web fonts are actually shaped for Arabic script
// only, not Urdu's naskh conventions
<p lang="ur" className="font-sans">{workerInstructionsUr}</p>

// ✅ After — explicit naskh stack for Urdu, matches tokens.css's :lang(ur) rule
<p lang="ur" className="font-naskh">{workerInstructionsUr}</p>
```

(`packages/ui/src/styles/tokens.css` already sets `:lang(ur) { font-family:
var(--fn-font-naskh); line-height: 1.9; }` globally — the class above is
belt-and-suspenders for a component that renders Urdu text outside a
`lang="ur"`-tagged ancestor.)

## Common mistakes, before/after

### Mistake: hardcoded margin

```tsx
// ❌ Before
<div className="ml-3 pr-2">

// ✅ After
<div className="ms-3 pe-2">
```

### Mistake: absolute positioning with `right`

```css
/* ❌ Before */
.badge { position: absolute; right: 8px; top: 8px; }

/* ✅ After */
.badge { position: absolute; inset-inline-end: 8px; top: 8px; }
```

### Mistake: text alignment

```tsx
// ❌ Before
<p className="text-left">{caption}</p>

// ✅ After
<p className="text-start">{caption}</p>
```

### Mistake: hardcoded Arabic string in JSX instead of i18n

```tsx
// ❌ Before — bypasses @foumn/i18n, foumn-watchtower flags this as drift
<button>احجز الآن</button>

// ✅ After
const t = useTranslations("landing");
<button>{t("cta.bookNow")}</button>
```

### Mistake: flex-direction assumptions

```tsx
// ❌ Before — assumes visual left-to-right order regardless of dir
<div className="flex flex-row">
  <Icon /><span>{label}</span>
</div>

// ✅ After — logical row order flips with dir automatically; no branch needed
<div className="flex flex-row rtl:flex-row-reverse">
  <Icon /><span>{label}</span>
</div>
// (Note: if Icon should visually lead the text in BOTH directions — e.g. a
// status icon — flex-row-reverse is usually wrong; only add it when the
// icon is meant to trail. Default to plain `flex flex-row` + gap and let
// source order match reading order whenever possible — that needs zero
// direction-handling at all.)
```

## Review checklist (use on any UI PR)

- [ ] No `ml-*`/`mr-*`/`pl-*`/`pr-*`/`left-*`/`right-*` Tailwind classes
- [ ] No `margin-left`/`margin-right`/`left:`/`right:` in hand-written CSS
- [ ] No component branching layout on `locale === 'ar'`
- [ ] Directional icons mirror correctly under `dir="rtl"`
- [ ] Numbers/dates use `-u-nu-latn` (Western digits) and `Asia/Riyadh`
- [ ] No hardcoded Arabic (or any) UI string outside `@foumn/i18n`
- [ ] Urdu text is tagged `lang="ur"` and renders in the naskh font
- [ ] Verified visually at `dir="rtl"` AND `dir="ltr"` (`en` locale), not
      just the default
