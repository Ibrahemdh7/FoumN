---
description: Summarise PROGRESS.md plus the current git state (branch, uncommitted changes, recent commits) in one short report.
---

Produce a short status summary combining:

1. **`PROGRESS.md`**: the current "الحالة الحالية" paragraph, which M1–M5
   milestone is active and how many of its checklist items are checked,
   any unchecked Week-0 blockers, and the last 3 rows of "سجل التحديثات".
2. **Git state**: current branch (`git status`), whether the working tree
   is clean, and the last 5 commits (`git log --oneline -5`).

Keep the combined summary to about a paragraph plus two short lists — this
is a quick orientation check, not a full watchtower pass. If a deeper
inspection (build health, drift, spec drift) is actually what's needed,
suggest running `/watchtower` instead of trying to reproduce it here.
