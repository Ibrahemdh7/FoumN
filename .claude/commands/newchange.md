---
description: "Start a new OpenSpec change under openspec/changes/ following this repo's exact flow. Usage: /newchange short-change-slug"
---

Start a new OpenSpec change for `$ARGUMENTS` (a short kebab-case slug — ask
for one if `$ARGUMENTS` is empty).

Load the `foumn-openspec-flow` skill and follow it exactly:

1. Check `ls openspec/changes/` first — confirm no change already covers
   this scope, and pick the next number in this repo's existing sequence.
2. Create `openspec/changes/<numbered-slug>/` with `proposal.md` and
   `tasks.md` at minimum.
3. If the change has externally observable behaviour, also create
   `specs/<capability>/spec.md` per affected capability (capability names
   must match `openspec/specs/` exactly — see the skill for the list),
   using the exact `## Purpose` / `## Requirements` / `### Requirement:` /
   `#### Scenario:` format — no deviation.
4. Add `design.md` only if the change makes a real architecture/library
   decision.
5. Cross-check `.claude/agents/INDEX.md`'s routing table and assign
   `tasks.md` items to the right owning agent.
6. Do not implement anything yet unless explicitly asked — this command
   scaffolds the change, it doesn't start coding against it.
