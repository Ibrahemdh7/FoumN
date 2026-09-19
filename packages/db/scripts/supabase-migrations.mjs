#!/usr/bin/env node
/**
 * يولّد `supabase/migrations/` من `packages/db/sql/` (مصدر الحقيقة).
 *
 * Supabase CLI يطبّق ملفات الهجرة بترتيب أسمائها الزمنية، وملفاتنا مرقّمة
 * أصلاً (001, 002, 010, ...). فنحوّل الرقم إلى طابع زمني ثابت — ثابت لا
 * متغيّر، حتى لا تتغيّر الهجرة المولَّدة مع كل تشغيل فتُعيد Supabase تطبيقها.
 *
 * التشغيل: npm run supabase:migrations --workspace=@foumn/db
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sqlDir = resolve(here, "..", "sql");
const outDir = resolve(here, "..", "..", "..", "supabase", "migrations");

// Anchor date for the generated timestamps. Bump ONLY if you need every
// migration re-stamped; changing it rewrites history for Supabase.
const ANCHOR = "20260918";

const files = readdirSync(sqlDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error(`[supabase:migrations] لا توجد ملفات .sql في ${sqlDir}`);
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const header = (name) =>
  `-- مولَّد تلقائياً من packages/db/sql/${name}\n` +
  `-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db\n\n`;

files.forEach((name, i) => {
  // 001_extensions.sql -> 20260918000100_extensions.sql
  const numeric = String(i + 1).padStart(4, "0");
  const slug = name.replace(/^\d+_/, "").replace(/\.sql$/, "");
  const target = `${ANCHOR}${numeric}00_${slug}.sql`;
  writeFileSync(join(outDir, target), header(name) + readFileSync(join(sqlDir, name), "utf8"));
  console.log(`  ${name}  →  supabase/migrations/${target}`);
});

console.log(`[supabase:migrations] وُلِّدت ${files.length} هجرة.`);
