#!/usr/bin/env bash
# استعادة فوم ان من نسخة. شغّله على بيئة اختبار أولاً — وفعلياً كل شهر.
# الاستخدام: ./restore.sh /srv/foumn/backups/2026-09-18_0200
set -euo pipefail

SRC="${1:?الاستخدام: restore.sh <مجلد-النسخة>}"
STACK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# shellcheck disable=SC1091
set -a; [ -f "${STACK_DIR}/.env" ] && . "${STACK_DIR}/.env"; set +a
: "${POSTGRES_DB:=postgres}"

echo "[restore] التحقق من السلامة..."
( cd "${SRC}" && sha256sum -c SHA256SUMS )

read -rp "سيُستبدل محتوى قاعدة البيانات الحالية. اكتب 'نعم' للمتابعة: " confirm
[ "${confirm}" = "نعم" ] || { echo "أُلغي."; exit 1; }

echo "[restore] قاعدة البيانات..."
docker compose -f "${STACK_DIR}/docker-compose.yml" exec -T db \
  pg_restore -U supabase_admin -d "${POSTGRES_DB}" --clean --if-exists --no-owner \
  < "${SRC}/db.dump"

echo "[restore] ملفات التخزين..."
docker run --rm \
  -v foumn-supabase_storage-data:/data \
  -v "${SRC}:/in:ro" \
  alpine:3.21 sh -c 'rm -rf /data/* && tar xzf /in/storage.tar.gz -C /data'

echo "[restore] تم. أعد تشغيل الحزمة: docker compose restart"
