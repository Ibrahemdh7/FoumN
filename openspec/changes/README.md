# Archive convention for `openspec/changes/`

A directory under `openspec/changes/` represents a proposal for a future
state — not yet built, or built but not yet folded into the baseline specs
under `openspec/specs/`. Once a change ships and is verified (see the
Definition of Done in `openspec/project.md`), it is archived. Archiving is
part of finishing the change, not an optional cleanup step later.

## What "archive" means here

1. **Fold first.** Take every `openspec/changes/<change-id>/specs/<capability>/spec.md`
   the change included, and merge its content into the matching
   `openspec/specs/<capability>/spec.md` (creating that capability's
   directory under `specs/` if this is its first change). The result is the
   new, complete baseline document for that capability — not a diff, not an
   appendix. If the change modified an existing requirement, the baseline
   now reads the modified version; if it added a requirement, the baseline
   now includes it; if it explicitly removed one, the baseline no longer
   has it.
2. **Rename, don't delete.** Move the change directory from
   `openspec/changes/<change-id>/` to
   `openspec/changes/archive/<change-id>/`. The `proposal.md`, `tasks.md`
   (now fully checked off), and `design.md` stay with it as the historical
   record of why and how that behaviour came to exist — they are not
   deleted, because `design.md` in particular often holds reasoning
   (library choices, rejected alternatives) that the baseline spec
   deliberately excludes.
3. **A change is archived whole.** Do not archive part of a multi-capability
   change while leaving the rest open. If a change touched
   `specs/dispatch/` and `specs/notifications/`, both fold and the whole
   change directory moves together.
4. **`openspec/changes/` (unarchived) always reflects what is currently
   proposed or in flight** — a quick `ls openspec/changes/` (excluding
   `archive/`) answers "what's being worked on right now that isn't true in
   production yet." `openspec/changes/archive/` is history, kept for
   context, never consulted to answer "what is currently true" — that
   question is always answered by `openspec/specs/`.

## Change IDs

Use a short, sequential, kebab-case id: `0001-monorepo-foundation`,
`0002-ical-sync-mvp`, `0003-worker-pwa-offline-queue`, and so on. The number
gives a stable, chronological sort in both `changes/` and
`changes/archive/`; the words after it are a human-readable slug, not a
restatement of the capability name (a change can span more than one
capability).
