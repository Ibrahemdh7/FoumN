---
name: foumn-openspec-flow
description: Use before writing any feature-level code in the FoumN repo, or when asked to start a change, propose a spec, or plan work under openspec/. Wraps the official OpenSpec 1.15 commands (/opsx:propose, /opsx:apply, /opsx:archive) with this repo's rules — numbered change ids, the eleven capability names, Arabic prose with English structural headings, delta specs, skip_specs for tooling-only changes, TDD-ordered tasks, and the PROGRESS.md/LESSONS.md hand-off.
---

# FoumN OpenSpec Flow

FoumN separates **what should exist** (`openspec/specs/` — current, deployed
truth) from **what should change** (`openspec/changes/<id>/`). The mechanics
are the official OpenSpec skills (`openspec-propose`, `openspec-apply-change`,
`openspec-archive-change`, … — invoked as `/opsx:*`). **This skill is the
FoumN layer on top:** the rules those generic skills can't know. The process
rationale and the exact delta format live in `openspec/WORKFLOW.md`; the
context injected into every `/opsx:*` request lives in `openspec/config.yaml`.

Prerequisite: `openspec --version` ≥ 1.15 (1.6 rejects our numeric ids with
"Change name must start with a letter"). If older, stop and ask the
orchestrator to run `npm i -g @fission-ai/openspec@latest` — never install
from a subagent.

## Before you start: never edit `openspec/specs/*` directly

If you're about to hand-edit `openspec/specs/<capability>/spec.md` for
anything other than a pure typo/wording fix that changes no behaviour — stop.
That file describes production truth and only changes when a change is
archived. Create a change instead.

## Step 1 — Pick the id and check for an in-flight change

```bash
ls openspec/changes/          # extend an in-flight change instead of duplicating it
openspec list --specs         # the capability inventory
```

- `<change-id>` = next 4-digit number + kebab slug: `0005-ical-parse-gathern`.
  Don't assume a number is free — read the listing.
- Capability paths are exactly one of the eleven under `openspec/specs/`:
  `calendar-sync`, `turnover-generation`, `dispatch`, `task-execution`,
  `host-portal`, `partner-portal`, `billing-and-vat`, `kits-and-inventory`,
  `notifications`, `ops-console`, `access-security`. A new capability is a
  product decision — say so in the proposal, don't slip one in.

## Step 2 — Propose with `/opsx:propose`

Run `/opsx:propose "<idea>"` (or `openspec new change <id>` and fill the
artifacts by hand). It writes `proposal.md`, delta specs, `design.md`,
`tasks.md`, then **stops** — planning only. FoumN checks on top of it:

- **proposal.md** — *Why now* cites the trigger (a `PROGRESS.md` milestone
  item, a `LESSONS.md` rule number, a Week-0 decision, a production finding).
  *Impact* lists touched packages/apps/tables.
- **Tooling/docs-only change** (no externally observable behaviour, like
  `0001` or `0004`) → add `skip_specs: true` to the change's `.openspec.yaml`.
  Never invent a requirement to satisfy the validator.
- **Delta specs** use `## ADDED|MODIFIED|REMOVED|RENAMED Requirements` —
  full format and a worked example in `openspec/WORKFLOW.md`. `MODIFIED`
  copies the whole existing block first. Scenarios are `####` exactly.
  Prose Arabic, structural headings + SHALL/MUST English.
- Requirements never name a library, function, table or column — that goes in
  `design.md`. Money scenarios in halalas VAT-inclusive; time scenarios in
  Asia/Riyadh local time; role-visible behaviour names the role.
- **design.md** records rejected alternatives. Any second copy of a truth
  names the guard that keeps it in sync (`LESSONS.md` rule 21).
- **tasks.md** is TDD-ordered: each implementation task follows the task that
  writes its failing test. The last tasks are always: verification commands
  with expected output · `PROGRESS.md` update · `LESSONS.md` entry if anything
  surprised · full-branch review by `specialized-codebase-archaeologist` for
  any change built in more than one wave (rule 22).

Then validate:

```bash
openspec validate <change-id> --strict
```

## Step 3 — Implement with `/opsx:apply`

- Load `test-driven-development` before writing implementation code and
  `verification-before-completion` before checking any task off.
- **Do not invent scope not in `tasks.md`.** If it must grow, `/opsx:update`
  the proposal and tasks first, in the same change, and say why.
- Check items off as they land, in the same commit series — never batch
  checkbox updates for later, never `[x]` without a reproducible proof.
- Assign tasks per `.claude/agents/INDEX.md`'s routing table.

## Step 4 — Archive with `/opsx:archive` (only once deployed and verified)

Ready only when its tests pass, its golden-path coverage (if any) is green,
and `PROGRESS.md` is updated per the Definition of Done in
`openspec/project.md`. `/opsx:archive` syncs the deltas into
`openspec/specs/` and moves the change to
`openspec/changes/archive/YYYY-MM-DD-<id>/`. Afterwards run
`openspec validate --specs --strict` and add a dated line to `PROGRESS.md`'s
«سجل التحديثات».

**Legacy changes:** 0001 has no specs (`skip_specs: true`) and archives
as-is; 0002 is already archived. **0003**'s specs are already deltas
(`## ADDED Requirements`, converted 2026-10-28) — don't convert them again.
Before archiving it, reconcile the ADDED requirements that refine a baseline
one into `## MODIFIED` blocks, as `openspec/changes/README.md` describes.
Don't hand-fold and hand-move a change.

## Directory reference

```
openspec/
├── config.yaml        # context + rules injected into every /opsx:* request
├── project.md         # product + engineering context — read first
├── WORKFLOW.md        # process + exact delta format (was openspec/AGENTS.md — init deletes that name)
├── specs/<capability>/spec.md
└── changes/
    ├── README.md      # archive convention — authoritative
    ├── archive/YYYY-MM-DD-<id>/
    └── <id>/{.openspec.yaml, proposal.md, design.md, tasks.md, specs/<capability>/spec.md}
```
