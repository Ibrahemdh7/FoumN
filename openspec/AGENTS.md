# OpenSpec — How an AI Assistant Works with FoumN

This describes the spec-driven workflow this repository follows, per
[OpenSpec](https://github.com/Fission-AI/OpenSpec). Read `openspec/project.md`
first for product context; this file is about *process*, not product.

If the `openspec` CLI is installed, `npx openspec@latest` scaffolds and
validates changes for you — treat any command name here as illustrative
(`npx openspec@latest init`, `npx openspec@latest validate`, etc.); this repo
does not assume a specific installed version, and the file layout below is
what actually matters.

## The core loop

OpenSpec separates **what should exist** (`openspec/specs/` — the current,
deployed truth) from **what should change** (`openspec/changes/<id>/` — a
proposal for a future truth, not yet built or not yet deployed).

1. **Before writing any feature-level code**, create a change directory:
   `openspec/changes/<change-id>/` containing at minimum `proposal.md` and
   `tasks.md`. If the change adds or modifies externally observable
   behaviour, it also contains `specs/<capability>/spec.md` — the delta spec
   for that capability, written as it will read *after* the change ships.
   A change that also makes an architectural or library-level decision (e.g.
   "why Drizzle over Prisma", "why this dispatch algorithm") adds
   `design.md` to record it.
2. **Implement against `tasks.md`**, checking items off as you go. Do not
   invent scope not in `tasks.md`; if scope needs to grow, update the
   proposal and tasks list first, in the same PR, and say why.
3. **When the change is deployed and verified** (its tests pass, its
   Playwright/golden-path coverage — if any — is green, `PROGRESS.md` is
   updated per the Definition of Done in `project.md`):
   - Fold the change's `specs/<capability>/spec.md` into the matching
     `openspec/specs/<capability>/spec.md` (create the capability directory
     under `specs/` if this is its first change). "Fold" means the baseline
     spec's Requirements section now reflects the new/changed behaviour —
     not a diff, the actual resulting document.
   - Move (do not copy) the change directory under
     `openspec/changes/` into an archived state — see
     `openspec/changes/README.md` for the exact archive convention used in
     this repo.
4. **Never edit `openspec/specs/*` directly for a behaviour change.** Specs
   under `specs/` describe what is currently true in production. A spec
   changes only as the last step of archiving a change that made it true.
   (Fixing a typo or clarifying wording that changes no behaviour is fine
   directly.)

## Spec format (strict — this is parsed, not prose)

Every `spec.md`, whether under `openspec/specs/<capability>/` or under
`openspec/changes/<id>/specs/<capability>/`, follows this exact shape:

```markdown
## Purpose

One short paragraph: what this capability is for, in plain language.

## Requirements

### Requirement: <name>

The system SHALL <externally observable behaviour, stated as a testable
obligation>.

#### Scenario: <name>

- **WHEN** <a triggering condition or actor action>
- **THEN** <the observable outcome>
- **AND** <an additional outcome, if any>

#### Scenario: <a second scenario for the same requirement, if needed>

- **WHEN** ...
- **THEN** ...
```

Rules:

- The document starts with `## Purpose`, then `## Requirements`. No other
  top-level sections.
- Each requirement is `### Requirement: <name>` followed by a sentence using
  **SHALL** (never "should", "will", or "may" for a hard requirement — reserve
  "MAY" only for genuinely optional behaviour, written as **MAY**).
- Every requirement has **at least one** `#### Scenario: <name>` immediately
  under it, before the next `### Requirement:`.
- A scenario is bullets only: `- **WHEN** ...`, `- **THEN** ...`, and
  optional `- **AND** ...` lines. No free prose inside a scenario.
- Requirements describe **externally observable behaviour** — what a user,
  another system, or a database client can see happen. They never name a
  library, a class, a function, a table column, or an internal module. ("The
  system SHALL merge overlapping bookings for the same unit into a single
  task" — not "the `merge()` function in `ical/reconcile.ts` SHALL...".) Any
  such implementation detail belongs in that change's `design.md`, never in
  `spec.md`.
- Requirement and scenario names are short and specific enough to grep for
  ("Overlapping bookings are merged", not "Booking handling").

## Worked mini-example

A change proposing that turnover tasks get a `pending_upload` flag when the
worker finishes offline would include
`openspec/changes/0007-pending-upload-flag/specs/task-execution/spec.md`
with (excerpt):

```markdown
## Purpose

Let a worker finish a task while offline or with a weak connection, without
losing photos or blocking the host's completion notification.

## Requirements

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

#### Scenario: Remaining photos finish uploading later

- **WHEN** the worker reopens the app with a working connection and the last
  queued photo for a `pending_upload` task finishes uploading
- **THEN** the task's `pending_upload` flag clears
- **AND** no other field of the task changes as a result
```

`design.md` for that same change would be the place to record *how* —
e.g. that this is implemented via an IndexedDB upload queue and a Postgres
trigger that flips `pending_upload` off when the photo count matches the
checklist's required count. That mechanism never appears in `spec.md`.

## Directory reference

```
openspec/
├── project.md              # this repo's product + engineering context (read first)
├── AGENTS.md                # this file
├── specs/<capability>/spec.md            # current, deployed truth, one capability per directory
└── changes/
    ├── README.md            # archive convention
    └── <change-id>/
        ├── proposal.md      # why, what, impact
        ├── tasks.md         # implementation checklist, kept current
        ├── design.md        # optional: architecture/library decisions this change makes
        └── specs/<capability>/spec.md   # optional: the future-state delta spec(s)
```

Capability names match `openspec/specs/` exactly:
`calendar-sync`, `turnover-generation`, `dispatch`, `task-execution`,
`host-portal`, `partner-portal`, `billing-and-vat`, `kits-and-inventory`,
`notifications`, `ops-console`, `access-security`. A change that spans more
than one capability includes one `spec.md` per capability it touches, each
under its own `changes/<id>/specs/<capability>/` directory.
