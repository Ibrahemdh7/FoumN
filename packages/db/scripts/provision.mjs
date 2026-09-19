#!/usr/bin/env node
/**
 * تهيئة قاعدة بيانات فوم ان على نسخة Supabase (CranL BaaS) — والتحقق منها.
 *
 * يُشغَّل من جهازك، لا من جلسة سحابية: بروكسي الخروج في جلسات Claude يحجب
 * cranl.net، فلا يمكن تشغيله من هناك.
 *
 * ما يفعله بالترتيب:
 *   1. يتصل ويطبع إصدار Postgres والامتدادات المتاحة (pg_cron / pg_net)
 *   2. يُنشئ دور التطبيق foumn_app إن لم يوجد
 *   3. يطبّق packages/db/sql/*.sql بالترتيب (idempotent، يقبل إعادة التشغيل)
 *   4. يجري أربعة اختبارات أمنية حقيقية بانتحال دور شريك
 *
 * ⚠️ المتطلّب السابق: الجداول تُنشأ من مخطط Drizzle، لا من ملفات sql/*.sql
 *    (لا يوجد فيها أي `create table`). فشغّل `npm run db:push` مرة واحدة قبل
 *    أول تشغيل لهذا السكربت — وإلا توقّف عند الخطوة [2ب] برسالة واضحة.
 *
 * التشغيل:
 *   $env:DIRECT_URL         = "postgres://postgres.<user>:<pass>@<host>:5432/postgres"
 *   $env:FOUMN_APP_PASSWORD = "<كلمة مرور قوية جديدة لدور التطبيق>"
 *   npm run db:push                      # مرة واحدة: ينشئ الجداول
 *   node packages/db/scripts/provision.mjs
 *
 * يقرأ DIRECT_URL أولاً ثم DATABASE_URL كاحتياطي.
 *
 * أضف --verify-only لتشغيل الاختبارات وحدها بلا تطبيق أي SQL.
 *
 * ⚠️ لا يطبع أي سرّ. و DATABASE_URL يجب أن يشير إلى المنفذ 5432 (session) لا
 *    6543 — تطبيق الهجرات عبر مجمّع المعاملات غير موثوق.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = dirname(fileURLToPath(import.meta.url));
const sqlDir = resolve(here, "..", "sql");
const verifyOnly = process.argv.includes("--verify-only");

// DIRECT_URL أولاً: عُرف المستودع (‏.env.example) يضع منفذ المعاملات 6543 في
// DATABASE_URL للتطبيق، والجلسة المباشرة 5432 في DIRECT_URL للهجرات. قراءة
// DATABASE_URL وحدها كانت تُخرج السكربت بخطأ فور تحميل .env الصحيح.
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const appPassword = process.env.FOUMN_APP_PASSWORD;

if (!url) {
  console.error("✖ لا DIRECT_URL ولا DATABASE_URL مضبوط. راجع رأس هذا الملف.");
  process.exit(1);
}
if (!appPassword) {
  // مطلوبة حتى مع --verify-only: الاختبارات الأمنية لا معنى لها إلا باتصال
  // بدور التطبيق. الاتصال كمالك يتجاوز امتيازات الأعمدة فيعطي إنذاراً كاذباً.
  console.error("✖ FOUMN_APP_PASSWORD غير مضبوط (كلمة مرور دور التطبيق).");
  process.exit(1);
}
// فحص إيجابي للمنفذ لا بحث نصّي: بحث `includes(":6543")` يمرّر أي منفذ آخر
// خاطئ بصمت، ويتعثّر بكلمة مرور تصادف أن تحوي السلسلة نفسها.
const parsedPort = new URL(url).port || "5432";
if (parsedPort !== "5432") {
  console.error(
    `✖ المنفذ ${parsedPort} غير صالح للهجرات. استخدم 5432 (session) لا ${parsedPort}` +
      (parsedPort === "6543" ? " (transaction pool)." : "."),
  );
  process.exit(1);
}

const sql = postgres(url, { max: 1, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });

/**
 * اتصال منفصل بدور التطبيق foumn_app.
 *
 * ⚠️ هذا ليس تفصيلاً: الاتصال الإداري أعلاه مالك للجداول، والمالك **يتجاوز**
 * امتيازات الأعمدة وسياسات RLS. اختبار أمني يُجرى عبره يمرّ دائماً ويخفي
 * الثغرة بدل كشفها. فكل اختبار في الخطوة [4] يمرّ من هنا.
 */
function appConnection() {
  const u = new URL(url);
  // مجمّع Supabase (Supavisor) يتطلّب معرّف المستأجر **داخل اسم المستخدم**
  // بصيغة <role>.<tenant> — اسم المستخدم الإداري هنا مثلاً "postgres.ibrahim".
  // بدون اللاحقة يردّ المجمّع (ENOIDENTIFIER) no tenant identifier provided
  // قبل أن يصل الطلب إلى Postgres أصلاً، فتفشل كل الاختبارات الأمنية بخطأ
  // اتصال لا بخطأ صلاحيات — وهو إنذار كاذب مُضلِّل.
  const tenant = decodeURIComponent(u.username).split(".").slice(1).join(".");
  u.username = tenant ? `foumn_app.${tenant}` : "foumn_app";
  u.password = appPassword;
  return postgres(u.toString(), { max: 1, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });
}

const ok = (m) => console.log(`  ✅ ${m}`);
const bad = (m) => console.log(`  ❌ ${m}`);
const info = (m) => console.log(`  ·  ${m}`);

async function step1Inspect() {
  console.log("\n[1] فحص النسخة");
  const [{ version }] = await sql`select version()`;
  info(version.split(",")[0]);

  const wanted = ["pg_cron", "pg_net", "pgcrypto", "pg_trgm"];
  const rows = await sql`
    select name, installed_version is not null as installed
    from pg_available_extensions where name = any(${wanted})`;
  for (const w of wanted) {
    const r = rows.find((x) => x.name === w);
    if (!r) bad(`${w}: غير متاح على هذه النسخة`);
    else if (r.installed) ok(`${w}: مثبّت`);
    else info(`${w}: متاح لكن غير مثبّت`);
  }
  const cronAvailable = rows.some((r) => r.name === "pg_cron");
  if (!cronAvailable) {
    info("⚠ pg_cron غير متاح ⇒ الجدولة عبر GitHub Actions تنادي /api/cron/*");
  }
}

async function step2AppRole() {
  console.log("\n[2] دور التطبيق foumn_app");
  const [existing] = await sql`select 1 from pg_roles where rolname = 'foumn_app'`;
  if (existing) {
    await sql.unsafe(`alter role foumn_app with login password '${appPassword.replace(/'/g, "''")}'`);
    ok("موجود — حُدِّثت كلمة المرور");
  } else {
    await sql.unsafe(`create role foumn_app login password '${appPassword.replace(/'/g, "''")}'`);
    ok("أُنشئ");
  }
  info("هذا هو الدور الذي يجب أن يشير إليه DATABASE_URL في التطبيق — لا postgres");
}

/**
 * حارس: ملفات sql/*.sql تضيف RLS ودوالّ و triggers **فوق جداول موجودة** — لا
 * تُنشئ الجداول. شكل الجداول يأتي من مخطط Drizzle عبر `drizzle-kit push`.
 * بدون هذا الحارس كان السكربت ينجح في 001 و002 ثم ينفجر عند 010 برسالة
 * `relation "organizations" does not exist` تاركاً النسخة في حالة وسطى.
 */
async function step2bRequireTables() {
  const [{ exists }] = await sql`
    select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'organizations'
    ) as exists`;
  if (!exists) {
    throw new Error(
      "مخطط public لا يحوي جدول organizations — الجداول لم تُنشأ بعد.\n" +
        "     ملفات sql/*.sql تفترض وجودها. شغّل أولاً:\n" +
        "       npm run db:push          # drizzle-kit push — ينشئ الجداول من مخطط Drizzle\n" +
        "     ثم أعد تشغيل هذا الأمر.",
    );
  }
  ok("الجداول موجودة — يمكن تطبيق السياسات فوقها");
}

async function step3ApplySql() {
  console.log("\n[3] تطبيق ملفات SQL");
  const files = readdirSync(sqlDir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    try {
      await sql.unsafe(readFileSync(join(sqlDir, f), "utf8"));
      ok(f);
    } catch (e) {
      bad(`${f} — ${e.message}`);
      throw e;
    }
  }
}

/** ينفّذ استعلاماً بدور تطبيقي منتحَل داخل معاملة، ويعيد النتيجة أو رسالة الخطأ. */
async function asRole(app, role, orgId, query) {
  try {
    return await app.begin(async (tx) => {
      await tx`select set_config('app.role', ${role}, true)`;
      await tx`select set_config('app.org_id', ${orgId ?? ""}, true)`;
      return { rows: await tx.unsafe(query) };
    });
  } catch (e) {
    return { error: e.message };
  }
}

async function step4Security() {
  console.log("\n[4] الاختبارات الأمنية (بدور foumn_app، لا بالمالك)");

  const [partner] = await sql`select id from partners order by created_at limit 1`;
  if (!partner) {
    info("لا توجد بيانات بذر — شغّل `npm run db:seed` ثم أعد التشغيل بـ --verify-only");
    return;
  }

  const app = appConnection();
  try {

  // أ. تسريب بين المستأجرين
  const a = await asRole(app, "partner_admin", partner.id,
    "select count(*)::int as tasks, count(distinct partner_id)::int as partners from partner_visible_tasks",
  );
  if (a.error) bad(`تسريب المستأجرين — تعذّر الفحص: ${a.error}`);
  else if (a.rows[0].partners <= 1) ok(`لا تسريب: ${a.rows[0].tasks} مهمة، شريك واحد`);
  else bad(`🔴 تسريب: الشريك يرى مهام ${a.rows[0].partners} شركاء`);

  // ب. سعر المضيف مخفي عن الشريك
  const b = await asRole(app, "partner_admin", partner.id, "select max(price_total_halalas) from turnover_tasks");
  if (b.error?.includes("permission denied")) ok("سعر المضيف محجوب عن الشريك");
  else if (b.error) bad(`سعر المضيف — خطأ غير متوقع: ${b.error}`);
  else bad("🔴 الشريك يقرأ سعر المضيف الكامل من الجدول الأساسي");

  // ج. كود الدخول المشفّر
  const c = await asRole(app, "partner_admin", partner.id, "select access_secret_encrypted from properties limit 1");
  if (c.error?.includes("permission denied")) ok("كود الدخول محجوب عن الشريك");
  else if (c.error) bad(`كود الدخول — خطأ غير متوقع: ${c.error}`);
  else bad("🔴 الشريك يقرأ كود الدخول المشفّر");

  // د. المنع بالتلقائي — يحاكي طلباً عبر PostgREST (لا يضبط app.role)
  const d = await app.begin(async (tx) => tx`select count(*)::int as n from partner_visible_tasks`);
  if (d[0].n === 0) ok("طلب بلا دور (PostgREST) يرى صفر صفوف — المنع هو الافتراض");
  else bad(`🔴 طلب بلا دور يرى ${d[0].n} صفاً — سياسات RLS لا تمنع بالتلقائي`);

  // هـ. المضيف/العمليات ما زالا يريان ما يحتاجانه
  const e = await asRole(app, "ops", null, "select count(*)::int as n from host_ops_tasks");
  if (!e.error && e.rows[0].n > 0) ok(`العمليات ترى ${e.rows[0].n} مهمة عبر host_ops_tasks`);
    else bad(`العمليات لا ترى شيئاً — الإصلاح كسر مساراً مشروعاً: ${e.error ?? "صفر صفوف"}`);
  } finally {
    await app.end({ timeout: 5 });
  }
}

try {
  await step1Inspect();
  if (!verifyOnly) {
    await step2AppRole();
    await step2bRequireTables();
    await step3ApplySql();
  }
  await step4Security();
  console.log("\nانتهى. أي ❌ أعلاه يجب أن يُحسم قبل أي بيانات حقيقية.\n");
} catch (e) {
  console.error(`\n✖ توقّف: ${e.message}\n`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
