# Archive convention for `openspec/changes/`

A directory under `openspec/changes/` represents a proposal for a future
state — not yet built, or built but not yet folded into the baseline specs
under `openspec/specs/`. Once a change ships and is verified (see the
Definition of Done in `openspec/project.md`), it is archived. Archiving is
part of finishing the change, not an optional cleanup step later.

## What "archive" means here

Since change 0004 this repo uses the official OpenSpec 1.x flow (CLI
`@fission-ai/openspec` 1.15+, see `openspec/WORKFLOW.md`). Archive with
`/opsx:archive` (or `openspec archive <change-id>`), which does steps 1–2 for you:

1. **Sync the deltas.** Every `openspec/changes/<change-id>/specs/<capability>/spec.md`
   is a *delta* (`## ADDED|MODIFIED|REMOVED|RENAMED Requirements`). Archive
   applies it to the matching `openspec/specs/<capability>/spec.md`, so the
   baseline becomes the new, complete document for that capability — not a
   diff, not an appendix. (`/opsx:sync` does this step alone, mid-change.)
2. **Move, don't delete.** The change directory moves to
   `openspec/changes/archive/YYYY-MM-DD-<change-id>/`. The `proposal.md`,
   `tasks.md` (now fully checked off), and `design.md` stay with it as the
   historical record of why and how that behaviour came to exist — they are
   not deleted, because `design.md` in particular often holds reasoning
   (library choices, rejected alternatives) that the baseline spec
   deliberately excludes.

**Legacy changes 0001–0003** predate this flow. **0001 and 0002** have no
`specs/` at all (tooling and presentation only) — since change 0004 each carries
a `.openspec.yaml` with `skip_specs: true`, so `openspec validate --strict`
passes and they archive as-is. **0003** holds full documents (`## Purpose` /
`## Requirements`) under `specs/`, which `openspec validate --strict` rejects
("not a delta section … ignored"). Before archiving it, rewrite each of its
`specs/<capability>/spec.md` as a delta against the current baseline (copy
whole requirement blocks under `## MODIFIED Requirements`, new ones under
`## ADDED Requirements`), run `openspec validate <change-id> --strict`, then
archive normally. Do not hand-fold and hand-move them — that bypasses the
validator that keeps the baseline parseable.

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
`0002-landing-page-redesign`, `0003-runtime-integrity`, and so on (OpenSpec
1.15 accepts the leading digit; 1.6 did not — keep the CLI current). Create it
with `/opsx:propose` or `openspec new change <id>` so it gets its
`.openspec.yaml`; a tooling/docs-only change sets `skip_specs: true` there. The number
gives a stable, chronological sort in both `changes/` and
`changes/archive/`; the words after it are a human-readable slug, not a
restatement of the capability name (a change can span more than one
capability).
