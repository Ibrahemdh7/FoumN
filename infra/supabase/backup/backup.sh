#!/usr/bin/env bash
# نسخ احتياطي ليلي لفوم ان — قاعدة البيانات + ملفات التخزين.
#
# الاستضافة الذاتية تعني أن هذا مسؤوليتنا لا مسؤولية مزوّد (اعتراض C17).
# نسخة لا تُختبر استعادتها ليست نسخة — انظر restore.sh و README.md.
#
# التشغيل (cron على المضيف، 02:00 بتوقيت الرياض):
#   0 2 * * *  /srv/foumn/infra/supabase/backup/backup.sh >> /var/log/foumn-backup.log 2>&1
set -euo pipefail

STACK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="${FOUMN_BACKUP_DIR:-/srv/foumn/backups}"
RETAIN_DAYS="${FOUMN_BACKUP_RETAIN_DAYS:-14}"
STAMP="$(TZ=Asia/Riyadh date +%Y-%m-%d_%H%M)"
DEST="${BACKUP_ROOT}/${STAMP}"

# shellcheck disable=SC1091
set -a; [ -f "${STACK_DIR}/.env" ] && . "${STACK_DIR}/.env"; set +a
: "${POSTGRES_DB:=postgres}"

mkdir -p "${DEST}"
echo "[backup] ${STAMP} → ${DEST}"

# ── 1. قاعدة البيانات ──────────────────────────────────────────────────
# -Fc أرشيف مضغوط يقبل الاستعادة الانتقائية. --no-owner لأن الأدوار
# تُنشأ من صورة supabase/postgres لا من النسخة.
docker compose -f "${STACK_DIR}/docker-compose.yml" exec -T db \
  pg_dump -U supabase_admin -d "${POSTGRES_DB}" -Fc --no-owner \
  > "${DEST}/db.dump"

# ── 2. ملفات التخزين (صور المهام) ──────────────────────────────────────
docker run --rm \
  -v foumn-supabase_storage-data:/data:ro \
  -v "${DEST}:/out" \
  alpine:3.21 tar czf /out/storage.tar.gz -C /data .

# ── 3. بصمة للتحقق من السلامة ──────────────────────────────────────────
( cd "${DEST}" && sha256sum db.dump storage.tar.gz > SHA256SUMS )

SIZE="$(du -sh "${DEST}" | cut -f1)"
echo "[backup] تم — ${SIZE}"

# ── 4. تنظيف النسخ القديمة ─────────────────────────────────────────────
find "${BACKUP_ROOT}" -maxdepth 1 -type d -name '20*' -mtime "+${RETAIN_DAYS}" \
  -exec rm -rf {} + 2>/dev/null || true

# ⚠️ نسخة على نفس الخادم ليست نسخة احتياطية. انسخها خارج الجهاز:
#   rclone sync "${BACKUP_ROOT}" <وجهة داخل السعودية>
# الوجهة يجب أن تبقى داخل المملكة حتى لا ينكسر الافتراض A10.
