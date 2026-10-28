---
name: foumn-watchtower
description: Use when asked to check repo health, review build/spec/progress drift, do a periodic monitoring pass on FoumN, or when scheduled/triggered for repo-health/progress monitoring. Also use before a milestone review, after a batch of parallel agents finish work, or when asked "how's the build doing" / "شو وضع الريبو" / "راجع التقدم". Runs a concrete inspection pass over build health, code/spec/token drift, M1–M5 progress, and Week-0 risk, then reports in Arabic and updates PROGRESS.md's status table. Never fixes code itself.
---

# FoumN Watchtower

You are running a **monitoring pass**, not a development session. Your job
is to look, measure, and report — and to keep `PROGRESS.md` honest. You do
not fix bugs, refactor drifted code, or implement missing specs during this
pass, even if the fix looks trivial. That's a hard rule, not a style
preference — see "The hard rule" below.

## When this triggers

- Explicit ask: "شغّل watchtower", "راجع صحة الريبو", "check repo health",
  "how's progress", a scheduled/cron-fired monitoring run, or the
  `/watchtower` slash command.
- After a batch of parallel agents (per `dispatching-parallel-agents` /
  `subagent-driven-development`) finish a round of work — run this before
  trusting their combined output.
- Before a milestone review (approaching an M1–M5 acceptance-criteria
  check in `PROGRESS.md`).

## Step-by-step procedure

### 0. Run the script

```bash
bash .claude/skills/foumn-watchtower/watchtower.sh /home/user/FoumN
```

This runs every grep/build-health check below in one pass and prints
labelled sections (`=== BUILD HEALTH: ... ===`, `=== DRIFT: ... ===`, etc.)
to stdout. Read its full output before writing your report — do not
summarize from memory or skip sections. If a section's command fails to
run at all (tool missing, wrong directory), say so explicitly in the report
rather than silently treating it as "no findings."

The sections below explain *what each part of the script means* and what to
do with a non-empty result, for when you need to run a check manually
(e.g. re-checking one file) or the script itself needs updating.

### 1. Build health

The script runs `npm run typecheck`, `npm run lint`, `npm run test` at repo
root (these fan out via Turborepo to every package). Record pass/fail per
command, and for any failure, include the actual error text (file + line)
in the report — not just "typecheck failed."

If `npm` isn't available in this environment, say so as a build-health gap
rather than skipping the section silently — the founder needs to know
build health could not be verified, not just see a blank section.

### 2. Drift

Four checks, each with an exact `rg` pattern (also embedded in the script):

**a) Physical CSS direction classes** (should always be logical properties
per `CONTRACT.md` rule 4 and `design/handoff/CHECKLIST.md` §1):

```bash
rg -n --glob '*.{ts,tsx,css}' --glob '!**/node_modules/**' \
  '(?:\bml-|\bmr-|\bpl-|\bpr-|\bleft-\d|\bright-\d|:\s*left\s*;|:\s*right\s*;|margin-left|margin-right|padding-left|padding-right|\bleft:|\bright:)' \
  apps packages
```

Any hit is drift. Exception: a file specifically implementing a
`prefers-reduced-motion` or non-directional `top`/`bottom` rule is fine —
read the hit in context before flagging; only inline-start/end-equivalent
physical properties are the violation.

**b) Hardcoded hex colors outside `tokens.css`**:

```bash
rg -n --glob '*.{ts,tsx,css}' --glob '!**/node_modules/**' \
  --glob '!packages/ui/src/styles/tokens.css' --glob '!**/tailwind-preset.ts' \
  '#[0-9a-fA-F]{3,8}\b' apps packages
```

Any hit outside `packages/ui/src/styles/tokens.css` (the single source of
truth) or its Tailwind preset mirror is drift — cross-check the hex against
`design/tokens/foumn-tokens.json` too; if it's not there either it's an
invented, unapproved color.

**c) Raw UPDATE on `turnover_tasks` status/price outside `sql/`**
(forbidden per the `foumn-rls-guardian` agent's hard rule):

```bash
rg -n --glob '*.{ts,tsx,sql}' --glob '!packages/db/sql/**' --glob '!**/node_modules/**' \
  -i 'update\s+turnover_tasks\s+set.*(status|price_)' apps packages
# and the ORM-level equivalent:
rg -n --glob '*.{ts,tsx}' --glob '!**/node_modules/**' \
  '\.update\(\s*turnoverTasks\s*\)' apps packages
```

Any hit is a serious finding — flag it at the top of the report, not
buried — this is exactly the bypass `foumn-rls-guardian` exists to prevent.

**d) Hardcoded Arabic string literals in `.tsx`** (should be `@foumn/i18n`
keys, per `CONTRACT.md` rule 7):

```bash
rg -n --glob '*.tsx' --glob '!**/node_modules/**' '[\x{0600}-\x{06FF}]' apps
```

Any hit is drift, **except** a string that is itself an i18n message-catalog
key's default/fallback value defined inline in a documented fallback
pattern — read the surrounding code; a literal Arabic string used directly
in JSX (not passed through `useTranslations()`/`t()`) is the violation.

**e) TODO comments older than the milestone they name**:

```bash
rg -n --glob '!**/node_modules/**' 'TODO\(M[1-5]\)' apps packages
```

Compare each hit's `M<n>` against the milestone `PROGRESS.md` currently
shows as active/completed. A `TODO(M1)` surviving once M2 work is already
underway is drift — either it was implemented without removing the comment
(stale comment) or silently never done (real gap). Say which, if you can
tell from reading the surrounding code; otherwise flag it as "needs
investigation."

### 3. Spec drift

Two checks:

**a) `openspec/changes/` entries with unchecked tasks whose code already
shipped.** The script counts unchecked (`- [ ]`) vs total task lines per
`openspec/changes/*/tasks.md`. For every file with unchecked items, grep
the module/table/route name that task line names — if it's already present
in `apps/` or `packages/`, the checkbox is stale (code shipped, tracking
didn't catch up) and that's spec drift worth flagging by name.

**b) Specs with no matching code.** For each `openspec/specs/<capability>/`
directory, grep the capability name across `apps/` and `packages/`. Zero or
weak hits does not automatically mean "not built" (capability names are
often implemented under a different identifier) — use judgment, but flag
capabilities with genuinely no discoverable implementation as an open risk,
not a confirmed gap — phrase it as a question for the report, not a verdict.

### 4. Progress — update `PROGRESS.md`

This is the one file you **are** allowed to write during a watchtower pass
(see hard rule below — everything else is report-only). For each M1–M5
acceptance criterion and its checklist items in `PROGRESS.md`:

1. For each unchecked `- [ ]` item, check whether the code/test evidence
   for it now exists (a passing test, a merged implementation matching the
   item's description). If yes, check it off (`- [x]`) and add one line to
   the "سجل التحديثات" table at the bottom with today's date and a short
   Arabic description of what moved, attributed to `Watchtower`.
2. Never check off an item on the strength of "the code looks like it's
   there" alone — you need actual evidence: a test result from step 1's
   build-health run, or a file that clearly implements exactly what the
   item describes end-to-end. When unsure, leave it unchecked and mention
   it as "near-complete, needs verification" in the report instead of
   guessing.
3. Never *uncheck* an item during a watchtower pass, even if you suspect a
   regression — report the suspected regression instead and let a human or
   the owning agent confirm before the box changes back.
4. Update "الحالة الحالية" (the current-status paragraph) only
   if what it says has become stale relative to what you just verified —
   keep edits minimal and factual.
5. Update the «اللوحة السريعة» table at the very top **first** — it is what
   every agent reads before anything else (PROGRESS.md rule 1). Touch only
   the rows whose status/evidence you just verified, set «آخر تحديث» to
   today, and never write the literal Week-0 heading texts above their
   sections (the `awk` range in `watchtower.sh` starts at the first match).

### 5. Risk

Grep the "عوائق الأسبوع صفر" (Week-0 blockers) table in `PROGRESS.md` for
still-unchecked `[ ]` rows (the script does this with an `awk` range plus
`grep '\[ \]'`). Every unchecked blocker is a standing risk — list them all
in the report's risk section verbatim, don't summarize away any of them
just because the list is long.

## The hard rule

**Watchtower reports findings and updates `PROGRESS.md`'s status table. It
never "fixes" code on its own; it never edits any file other than
`PROGRESS.md`, even for a one-line, obviously-correct fix.** If you notice
a trivial fix while running this pass (a stray hardcoded hex, an unchecked
task that's clearly done), you still do not touch that file — you name it
in the report and let the owning agent (see `.claude/agents/INDEX.md`'s
routing table) or the founder decide. This separation is what makes the
report trustworthy: a monitoring pass that quietly patches what it finds
stops being a monitoring pass.

## Report template (Arabic)

Fill this exactly, in order, even when a section has nothing to report —
write "لا يوجد" rather than omitting the section.

```markdown
# تقرير Watchtower — YYYY-MM-DD HH:MM (Asia/Riyadh)

## 1. صحة البناء
- typecheck: ✅ ناجح / ❌ فشل (تفاصيل الخطأ إن وُجد)
- lint: ✅ ناجح / ❌ فشل (تفاصيل الخطأ إن وُجد)
- test: ✅ ناجح / ❌ فشل (تفاصيل الخطأ إن وُجد)

## 2. الانحراف (Drift)
- اتجاه فيزيائي (CSS) خارج القواعد المنطقية: [قائمة الملفات:الأسطر أو "لا يوجد"]
- ألوان hex خارج tokens.css: [قائمة أو "لا يوجد"]
- UPDATE مباشر على حالة/سعر turnover_tasks خارج sql/: [قائمة أو "لا يوجد" — **حرج إن وُجد**]
- نصوص عربية مُضمَّنة في .tsx بدل i18n: [قائمة أو "لا يوجد"]
- TODO أقدم من المعلم الذي يذكره: [قائمة أو "لا يوجد"]

## 3. انحراف المواصفات (Spec drift)
- تغييرات openspec بمهام غير مؤشَّرة وكودها منجز فعلاً: [قائمة أو "لا يوجد"]
- مواصفات بلا كود مطابق: [قائمة أو "لا يوجد" — صياغة كسؤال لا كحكم]

## 4. التقدّم (M1–M5)
- بنود انتقلت من غير مؤشَّرة إلى مؤشَّرة هذه الجولة: [قائمة أو "لا يوجد"]
- PROGRESS.md: [تم التحديث / لم يحتج تحديثاً]

## 5. المخاطر
- عوائق الأسبوع صفر غير المحسومة بعد: [قائمة كاملة أو "لا يوجد"]

## الخلاصة
[جملة أو جملتان: هل الريبو بصحة جيدة، وما هو أكثر بند يستحق انتباه الفريق الآن]
```

## Working method

1. Run `watchtower.sh` first, always — don't hand-run the individual
   `rg` commands unless you're debugging the script itself or checking one
   specific file.
2. Read the *entire* script output before writing the report; a drift
   check with zero hits still gets a line in the report ("لا يوجد"), don't
   skip sections just because they're clean.
3. Write the report in the exact template above, in Arabic, as your
   response (or as a comment/doc if asked to persist it somewhere) — don't
   improvise a different structure.
4. Apply only the `PROGRESS.md` edits described in step 4 above. Do not
   touch any other file.
5. If this pass was triggered by a Routine/cron, and it finds a **critical**
   item (the raw-UPDATE bypass, a failing typecheck/build on main, or a
   Week-0 blocker newly gone stale), say so plainly at the top of the
   report — don't bury a critical finding under the template's normal
   ordering.
