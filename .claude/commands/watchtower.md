---
description: Run the FoumN Watchtower monitoring pass (build health, drift, spec drift, progress, risk) and update PROGRESS.md.
---

Run the `foumn-watchtower` skill now (`.claude/skills/foumn-watchtower/
SKILL.md`). Follow its step-by-step procedure exactly:

1. Run `bash .claude/skills/foumn-watchtower/watchtower.sh /home/user/FoumN`
   and read its full output.
2. Produce the Arabic report using the skill's report template, in order,
   including sections with no findings ("لا يوجد").
3. Update only `PROGRESS.md`'s status table per the skill's step 4 rules —
   check off items with real evidence only, never uncheck anything, log
   each change in the "سجل التحديثات" table.
4. Do not edit, fix, or refactor any other file during this pass — findings
   are reported, not fixed, per the skill's hard rule.

If invoked with `$ARGUMENTS`, treat it as extra context to focus the pass on
(e.g. a milestone name or a specific package) — still run every section of
the procedure, just weight the "الخلاصة" summary toward that focus.
