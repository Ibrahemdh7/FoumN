---
description: "Implement a Google Stitch design from design/stitch/<folder>/ using the foumn-stitch-implementer agent. Usage: /stitch host/today"
---

Implement the design at `design/stitch/$ARGUMENTS/`.

Launch (or act as) `.claude/agents/foumn/foumn-stitch-implementer.md` with
Sonnet, effort high, for this task:

1. Open `design/stitch/$ARGUMENTS/spec.md`. If it doesn't exist or its
   **الحالة (status)** field is not `approved`, stop immediately and report
   which is missing — do not implement a draft screen.
2. Spot-check `design/handoff/CHECKLIST.md` against the actual screen
   folder contents (Stitch link, PNG/JPG, exported HTML/CSS if any) — don't
   trust a checked box you haven't verified against the folder's real
   contents.
3. Follow every rule in `.claude/agents/foumn/foumn-stitch-implementer.md`:
   token mapping (no raw hex), logical CSS properties only, reuse
   `@foumn/ui`, implement every state `spec.md` §3 calls for.
4. If `design/stitch/$ARGUMENTS/` is under `worker/`, also defer to
   `.claude/agents/foumn/foumn-worker-ux-agent.md`'s rules (48px targets,
   icons-over-words, offline queue, three languages).
5. Load the `foumn-arabic-ui` skill before writing any JSX/CSS.
6. On completion, flip `spec.md`'s **الحالة** to `implemented` and update
   `PROGRESS.md`'s relevant milestone line.

If `$ARGUMENTS` is empty, ask which screen folder under `design/stitch/` to
implement — do not guess.
