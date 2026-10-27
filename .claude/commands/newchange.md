---
description: "Start a new OpenSpec change under openspec/changes/ the FoumN way (wraps /opsx:propose). Usage: /newchange short-change-slug"
---

Start a new OpenSpec change for `$ARGUMENTS` (a short kebab-case slug — ask
for one if `$ARGUMENTS` is empty).

Load the `foumn-openspec-flow` skill and follow it exactly:

1. Confirm `openspec --version` is ≥ 1.15, then check `ls openspec/changes/`
   and `openspec list --specs` — confirm no change already covers this scope,
   and pick the next 4-digit number in the existing sequence.
2. Run the `openspec-propose` workflow (`/opsx:propose`) with the id
   `<number>-$ARGUMENTS`. It creates `proposal.md`, delta specs, `design.md`
   and `tasks.md` and then stops — planning only.
3. Apply the FoumN checks from the skill: capability paths from the eleven in
   `openspec/specs/` only; delta format (`## ADDED|MODIFIED|… Requirements`);
   `skip_specs: true` in `.openspec.yaml` for a tooling/docs-only change;
   TDD-ordered tasks ending with verification, `PROGRESS.md`, `LESSONS.md`
   and the full-branch review.
4. Run `openspec validate <id> --strict` and report the result.
5. Cross-check `.claude/agents/INDEX.md`'s routing table and assign
   `tasks.md` items to the right owning agent.
6. Do not implement anything — implementation starts only on an explicit
   request, through `/opsx:apply`.
