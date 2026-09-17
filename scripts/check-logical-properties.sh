#!/usr/bin/env bash
# FoumN — يمنع استخدام فئات Tailwind الفيزيائية للاتجاه (RTL-first guard)
# Fails if physical Tailwind direction utilities are found in apps/ or
# packages/ .tsx files. FoumN is Arabic-first / RTL-first, so only CSS
# logical properties (ms-/me-/ps-/pe-/start-/end-) are allowed.
set -euo pipefail

cd "$(dirname "$0")/.."

# Physical direction utility classes we forbid, as a grep -E pattern.
# Matches a Tailwind token boundary followed by one of the banned prefixes.
PATTERN='(^|[[:space:]"'"'"'`])(ml|mr|pl|pr|left|right|border-l|border-r|rounded-l|rounded-r|text-left|text-right)-[a-zA-Z0-9._\[\]/:-]*'

FILES=$(git ls-files 'apps/*.tsx' 'packages/*.tsx' 2>/dev/null || true)

if [ -z "$FILES" ]; then
  echo "لا توجد ملفات .tsx للفحص بعد (no .tsx files to check yet)."
  exit 0
fi

MATCHES=$(printf '%s\n' "$FILES" | xargs -r grep -InE "$PATTERN" || true)

if [ -n "$MATCHES" ]; then
  echo "خطأ: تم العثور على فئات Tailwind فيزيائية الاتجاه (ml-/mr-/pl-/pr-/left-/right-/text-left/text-right/border-l-/border-r-/rounded-l-/rounded-r-)."
  echo "التطبيق عربي أولاً ويدعم RTL — استخدم الخصائص المنطقية بدلاً من ذلك: ms-/me-/ps-/pe-/start-/end-"
  echo ""
  echo "Error: physical direction Tailwind classes found. Use logical properties instead (ms-/me-/ps-/pe-/start-/end-)."
  echo ""
  echo "$MATCHES"
  exit 1
fi

echo "OK: لا توجد فئات اتجاه فيزيائية (no physical direction classes found)."
