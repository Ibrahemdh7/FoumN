#!/usr/bin/env bash
# .claude/skills/foumn-watchtower/watchtower.sh
#
# Read-only inspection pass for the FoumN monorepo. Runs the checks the
# foumn-watchtower skill's SKILL.md describes, prints them to stdout in
# labelled sections so the calling agent can transcribe results into the
# Arabic report template and into PROGRESS.md's status table.
#
# This script NEVER modifies repo files (except that the calling agent, not
# this script, may separately edit PROGRESS.md after reading the output).
# It exits 0 even when it finds problems — problems are data for the report,
# not a script failure. It exits non-zero only if it cannot run at all
# (wrong directory, git not found).
#
# Usage: bash .claude/skills/foumn-watchtower/watchtower.sh [repo_root]
# Default repo_root: two levels up from this script's own directory's
# grandparent (i.e. the repo root when run from a normal checkout), but you
# should generally just pass the repo root explicitly.

set -uo pipefail

REPO_ROOT="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
cd "$REPO_ROOT" || { echo "FATAL: cannot cd to repo root: $REPO_ROOT" >&2; exit 1; }

if ! command -v rg >/dev/null 2>&1; then
  echo "FATAL: ripgrep (rg) not found on PATH — required for the drift scan." >&2
  exit 1
fi

hr() { printf '\n=== %s ===\n' "$1"; }

# ── 1. Build health ─────────────────────────────────────────────────────
hr "BUILD HEALTH: npm run typecheck"
if command -v npm >/dev/null 2>&1; then
  npm run typecheck 2>&1 || echo "[watchtower] typecheck reported failures above (see output) — reported, not fixed."
else
  echo "[watchtower] npm not on PATH — cannot run typecheck. Report this as a build-health gap."
fi

hr "BUILD HEALTH: npm run lint"
if command -v npm >/dev/null 2>&1; then
  npm run lint 2>&1 || echo "[watchtower] lint reported failures above (see output) — reported, not fixed."
fi

hr "BUILD HEALTH: npm run test"
if command -v npm >/dev/null 2>&1; then
  npm run test 2>&1 || echo "[watchtower] test reported failures above (see output) — reported, not fixed."
fi

# ── 2. Drift ─────────────────────────────────────────────────────────────
hr "DRIFT: physical CSS direction classes (should be logical only)"
rg -n --glob '*.{ts,tsx,css}' --glob '!**/node_modules/**' \
  '(?:\bml-|\bmr-|\bpl-|\bpr-|\bleft-\d|\bright-\d|:\s*left\s*;|:\s*right\s*;|margin-left|margin-right|padding-left|padding-right|\bleft:|\bright:)' \
  apps packages 2>/dev/null || echo "(none found)"

hr "DRIFT: hardcoded hex colors outside tokens.css"
rg -n --glob '*.{ts,tsx,css}' --glob '!**/node_modules/**' \
  --glob '!packages/ui/src/styles/tokens.css' \
  --glob '!**/tailwind-preset.ts' \
  '#[0-9a-fA-F]{3,8}\b' apps packages 2>/dev/null || echo "(none found)"

hr "DRIFT: raw UPDATE on turnover_tasks status/price outside sql/"
rg -n --glob '*.{ts,tsx,sql}' --glob '!packages/db/sql/**' --glob '!**/node_modules/**' \
  -i 'update\s+turnover_tasks\s+set.*(status|price_)' apps packages 2>/dev/null || echo "(none found)"
echo "[watchtower] Also check ORM-level updates that bypass this text grep, e.g. drizzle's"
echo "  .update(turnoverTasks).set({ status: ... }) — grep separately if the above is empty:"
rg -n --glob '*.{ts,tsx}' --glob '!**/node_modules/**' \
  '\.update\(\s*turnoverTasks\s*\)' apps packages 2>/dev/null || echo "(none found)"

hr "DRIFT: hardcoded Arabic string literals in .tsx (should be i18n keys)"
rg -n --glob '*.tsx' --glob '!**/node_modules/**' \
  '[\x{0600}-\x{06FF}]' apps 2>/dev/null || echo "(none found)"

hr "DRIFT: TODO comments older than the milestone they name"
rg -n --glob '!**/node_modules/**' 'TODO\(M[1-5]\)' apps packages 2>/dev/null || echo "(none found)"
echo "[watchtower] For each hit above, compare the M-number against PROGRESS.md's current"
echo "  milestone. A TODO(M1) hit while M2 or later is already underway is drift — that TODO"
echo "  either got implemented without removing the comment, or was silently skipped."

# ── 3. Spec drift ────────────────────────────────────────────────────────
hr "SPEC DRIFT: openspec/changes/ entries with unchecked tasks"
if [ -d openspec/changes ]; then
  for f in openspec/changes/*/tasks.md; do
    [ -f "$f" ] || continue
    unchecked=$(grep -c '^\s*- \[ \]' "$f" 2>/dev/null || echo 0)
    total=$(grep -c '^\s*- \[[ x]\]' "$f" 2>/dev/null || echo 0)
    echo "$f : $unchecked/$total unchecked"
  done
else
  echo "(no openspec/changes directory)"
fi
echo "[watchtower] For each file above with unchecked items, spot-check whether the code"
echo "  those items describe has actually shipped already (grep the module/table name it"
echo "  names) — an unchecked box whose code is already in apps/ or packages/ is spec drift."

hr "SPEC DRIFT: specs with no matching code (heuristic — needs human/agent judgment)"
if [ -d openspec/specs ]; then
  for d in openspec/specs/*/; do
    cap=$(basename "$d")
    echo "-- capability: $cap"
    rg -l "$cap" apps packages --glob '!**/node_modules/**' 2>/dev/null | head -5 || echo "   (no direct references found — inspect manually before flagging)"
  done
else
  echo "(no openspec/specs directory)"
fi

# ── 5. Risk ──────────────────────────────────────────────────────────────
hr "RISK: Week-0 blockers still unchecked (from PROGRESS.md)"
if [ -f PROGRESS.md ]; then
  awk '/عوائق الأسبوع صفر/,/سجل قرارات الأسبوع صفر/' PROGRESS.md | grep '\[ \]' || echo "(none unchecked, or section not found — verify manually)"
else
  echo "PROGRESS.md not found"
fi

hr "watchtower.sh pass complete"
echo "This script only reports. Nothing in the working tree was modified."
echo "Next: fill the Arabic report template in SKILL.md, then (only PROGRESS.md's status"
echo "table) may be updated by the agent per SKILL.md step 4."
