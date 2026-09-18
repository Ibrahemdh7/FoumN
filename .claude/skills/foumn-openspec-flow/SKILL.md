---
name: foumn-openspec-flow
description: Use before writing any feature-level code in the FoumN repo, or when asked to start a change, propose a spec, or plan work under openspec/. Walks the exact OpenSpec change flow this repo follows — create change, write spec/tasks, implement against tasks.md, then fold into openspec/specs/ and archive. Gives the exact directory layout and heading format this repo's tooling and agents expect.
---

# FoumN OpenSpec Flow

FoumN separates **what should exist** (`openspec/specs/` — current, deployed
truth) from **what should change** (`openspec/changes/<id>/` — a proposal
not yet built or not yet deployed). This skill is the mechanical how-to for
that loop in this specific repo. The process rationale lives in
`openspec/AGENTS.md` — read that once; this skill is the checklist you
follow every time you actually run the loop.

## Before you start: never edit `openspec/specs/*` directly

If you're about to hand-edit a file under `openspec/specs/<capability>/
spec.md` for anything other than a pure typo/wording fix that changes no
behaviour — stop. That file describes production truth and only changes as
the last step of archiving a change (step 4 below). Go create a change
directory instead.

## Step 1 — Create the change directory

```bash
mkdir -p openspec/changes/<change-id>/specs/<capability>
```

- `<change-id>` is a short kebab-case slug, numbered if there's an existing
  sequence to continue (this repo's first change was `0001-monorepo-
  foundation` — check `ls openspec/changes/` for the next number/style in
  use, don't assume `0001` is free).
- `<capability>` must be one of the eleven names already used under
  `openspec/specs/`: `calendar-sync`, `turnover-generation`, `dispatch`,
  `task-execution`, `host-portal`, `partner-portal`, `billing-and-vat`,
  `kits-and-inventory`, `notifications`, `ops-console`, `access-security`.
  A change touching more than one capability gets one `specs/<capability>/
  spec.md` per capability it touches — don't cram two capabilities into one
  file.
- If the change is pure scaffolding/tooling with no externally observable
  behaviour change (like `0001-monorepo-foundation`), it may skip the
  `specs/` subdirectory entirely — only `proposal.md` and `tasks.md` are
  required at minimum.

## Step 2 — Write `proposal.md`

Short and concrete: why this change, what it does, what it affects. No
fixed template is enforced by tooling, but always answer:

- **Why now** — what triggers this change (a milestone item in
  `PROGRESS.md`, a Week-0 decision now resolved, a bug found in production).
- **What** — the capability/capabilities affected and the shape of the
  change in one paragraph.
- **Impact** — which packages/apps/tables it touches, and anything it
  supersedes (reference the exact `CONTRACT.md` section or ADR if it
  overrides a prior decision, the way `CONTRACT.md`'s own "STACK CHANGE"
  section does for C17/A6).

## Step 3 — Write `specs/<capability>/spec.md` (delta spec)

**Exact required shape — this is parsed by OpenSpec tooling, not free
prose:**

```markdown
## Purpose

One short paragraph: what this capability is for, in plain language.

## Requirements

### Requirement: <short, specific, greppable name>

The system SHALL <externally observable behaviour, stated as a testable
obligation>.

#### Scenario: <short, specific name>

- **WHEN** <a triggering condition or actor action>
- **THEN** <the observable outcome>
- **AND** <an additional outcome, if any>
```

Rules, no exceptions:

- Starts with `## Purpose`, then `## Requirements`. No other top-level
  section headings.
- Every requirement uses **SHALL** for a hard requirement (never "should"
  or "will"); reserve **MAY** only for genuinely optional behaviour.
- Every `### Requirement:` has at least one `#### Scenario:` immediately
  under it before the next requirement.
- A scenario is **bullets only** (`**WHEN**` / `**THEN**` / optional
  `**AND**`) — no free prose inside a scenario block.
- Requirements describe externally observable behaviour only — never name a
  library, function, table, column or module. "The system SHALL merge
  overlapping bookings for the same unit into a single task," never "the
  `merge()` function in `ical/reconcile.ts` SHALL...". Implementation detail
  goes in `design.md` (step 3b), never here.
- Requirement/scenario names are short and specific enough to `grep` for —
  "Overlapping bookings are merged," not "Booking handling."

Worked example (from `openspec/AGENTS.md`, keep this shape):

```markdown
### Requirement: Task completion tolerates incomplete photo upload

The system SHALL accept a task completion action even when not all required
photos have finished uploading, and SHALL mark the task `pending_upload`
until every required photo for that task has been received by storage.

#### Scenario: Worker finishes with photos still queued locally

- **WHEN** a worker taps "finish" on a task whose checklist and required
  photo captures are complete, but 3 of 14 photos are still queued for
  upload
- **THEN** the task transitions to `completed` with `pending_upload = true`
- **AND** the host is notified of completion immediately, without waiting
  for the remaining uploads
```

### Step 3b — `design.md` (optional, add when there's a real decision)

Add `openspec/changes/<id>/design.md` when the change makes an
architectural or library-level call (why Drizzle over Prisma, why this
dispatch ordering algorithm, why a trigger vs. an application-level check).
This is where implementation mechanism lives — table names, function names,
the actual algorithm — everything `spec.md` is forbidden from naming.

## Step 4 — Write `tasks.md` and implement against it

- A flat or lightly-grouped checklist (`- [ ]` / `- [x]`), grouped under
  `##` headings by area if it's large (see `openspec/changes/0001-monorepo-
  foundation/tasks.md` for the pattern: `## Workspace & tooling`, `##
  Apps`, `## Packages`, etc.).
- Implement strictly against this list. **Do not invent scope not in
  `tasks.md`** — if scope needs to grow mid-implementation, update
  `proposal.md` and `tasks.md` first, in the same change, and say why in
  the proposal, before writing the code that needs the new scope.
- Check items off as they land, in the same PR/commit series that
  implements them — don't batch checkbox updates for later.

## Step 5 — Fold and archive (only once deployed and verified)

A change is ready to fold only when: its tests pass, its
Playwright/golden-path coverage (if any) is green, and `PROGRESS.md` is
updated per the Definition of Done in `openspec/project.md`. Then:

1. **Fold**, don't diff: take each `openspec/changes/<id>/specs/
   <capability>/spec.md` and merge it into `openspec/specs/<capability>/
   spec.md` (create the capability directory under `specs/` if this is its
   first change) so that the baseline spec's `## Requirements` section is
   the actual, current, resulting document — not a changelog of what
   changed.
2. **Move, don't copy**, the change directory into the archived location —
   check `openspec/changes/README.md` for this repo's exact archive
   convention (naming/location) before moving anything, since that file is
   authoritative over this skill if they ever disagree.
3. Confirm `openspec/specs/<capability>/spec.md` alone, post-fold, still
   satisfies the strict format in Step 3 — a bad fold (e.g. leaving two
   `## Purpose` headings) breaks parsing for every future change.

## Directory reference (copy exactly)

```
openspec/
├── project.md                              # product + engineering context — read first
├── AGENTS.md                                # process rationale — read once
├── specs/<capability>/spec.md               # current, deployed truth
└── changes/
    ├── README.md                            # archive convention — authoritative
    └── <change-id>/
        ├── proposal.md
        ├── tasks.md
        ├── design.md                        # optional
        └── specs/<capability>/spec.md       # optional — only if behaviour changes
```

## Working method

1. Before writing any feature-level code, check `ls openspec/changes/` — is
   there already a change in flight for this capability? Extend its
   `tasks.md` instead of starting a duplicate.
2. Use `writing-plans` alongside this skill for the actual task breakdown
   inside `tasks.md` when the change is large enough to need one.
3. Cross-check `agents/INDEX.md`'s routing table for who owns the
   capability you're changing before assigning `tasks.md` items to a
   specific agent.
4. After folding (Step 5), update `PROGRESS.md`'s relevant milestone
   checklist and add a line to its "سجل التحديثات" table.
