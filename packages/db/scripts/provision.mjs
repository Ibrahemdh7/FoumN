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
 *   4. يجري خمسة اختبارات أمنية حقيقية بانتحال دور شريك
 *
 * ⚠️ **كود الخروج هو منتج هذا السكربت، لا مخرجاته المطبوعة.**
 *   المواصفة (`openspec/.../access-security/spec.md` — «Isolation is proven on
 *   every deployment, not assumed») تطلب أن **يفشل النشر** إذا لم يصمد أي فحص.
 *   فكل ❌ وكل ⛔ يضبط `process.exitCode = 1` **فور وقوعه**، والسطر الأخير
 *   `FOUMN_PROVISION_VERIFY result=…` يُطابق الكود عدداً بعدد ليصلح بوابةً
 *   آلية في CI أو خطوة نشر، لا قراءةً بشرية.
 *
 *   الدرس الذي وُلد من هذا الملف نفسه (LESSONS.md، «الحارس الذي يحذّر ولا
 *   يَقتل ليس حارساً»): حارس يطبع الفشل ثم يخرج بصفر أسوأ من لا حارس —
 *   يُنتج نشراً أخضر فوق عزل لم يُختبَر، ويُدرِّب القارئ على تخطّي التحذير.
 *
 * ⚠️ **«لم يُفحَص» ليس «نجح».** قاعدة بلا بيانات بذر لا يمكن أن تُثبت فيها
 *   عزلة: `count = 0` على جدول فارغ يمرّ فراغياً. فالفحص الذي تعذّر إثباته
 *   يُسجَّل ⛔ «غير مُثبَت» — يُميَّز عن ❌ في **النصّ والعدّاد** لأن العلاج
 *   مختلف (`db:seed` مقابل إصلاح سياسة)، ولا يُميَّز عنه في **كود الخروج**
 *   لأن الأثر واحد: نسخة لم يُثبَت فيها شيء ليست نسخة اجتازت.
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
 * ⚠️ لا يطبع أي سرّ: كل رسالة خطأ تمرّ عبر redact() قبل الطباعة. و DATABASE_URL
 *    يجب أن يشير إلى المنفذ 5432 (session) لا 6543 — تطبيق الهجرات عبر مجمّع
 *    المعاملات غير موثوق.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sqlDir = resolve(here, "..", "sql");

/* ════════════════════ المنطق النقي: الحكم والعدّ وكود الخروج ════════════════════
 *
 * كل ما تحت هذا العنوان دوالّ نقية مصدَّرة، بلا اتصال ولا طباعة. السبب واحد:
 * «يكتشف الخلل ويخرج بكود 0» هو العيب الذي وُجد هذا القسم لمنع عودته، فيجب أن
 * يكون قابلاً للإثبات باختبار وحدة بلا قاعدة حيّة — لا محبوساً في دالة داخلية
 * لا يبلغها إلا اتصال حقيقي بنسخة إنتاج.
 */

/** فحص صمد: أثبت الشيء الذي وُجد ليثبته. */
export const PASS = "pass";
/** فحص سقط: القاعدة أجابت بما يناقض المطلوب — أو تعذّر إجراؤه لخطأ غير متوقع. */
export const FAIL = "fail";
/** فحص جرى لكنه لم يُثبت شيئاً (بيانات ناقصة) — أخضر فراغي لولا هذه الحالة. */
export const UNPROVEN = "unproven";

const GLYPH = { [PASS]: "✅", [FAIL]: "❌", [UNPROVEN]: "⛔" };

/**
 * عدد الفحوص الأمنية التي **يجب** أن يُبلَّغ عن نتيجة كل واحد منها في كل تشغيل.
 *
 * ليس تجميلاً في الملخّص: تشغيل انقطع بعد الفحص الثاني يترك ثلاثة بلا نتيجة،
 * وثلاثة بلا نتيجة ليست ثلاثة نجحت. الفارق `expected - reported` يدخل كود
 * الخروج مباشرة، فلا يوجد مسار «صامت» يبدو ناجحاً لأنه لم يصل إلى الفحص.
 */
export const SECURITY_CHECKS = 5;

/**
 * سجلّ النتائج — بديل `ok()/bad()/info()` القديمة.
 *
 * ⚠️ الفارق الجوهري عن القديم: `fail()` و`unproven()` و`error()` **تضبط كود
 * الخروج فور النداء**، لا في الملخّص وحده. الملخّص يؤكّد الفشل ولا يُنشئه:
 * تشغيل ينفجر بعد أول ❌ وقبل بلوغ الملخّص يجب أن يخرج بـ1 أيضاً.
 *
 * `setExitCode` محقون ليبقى القرار قابلاً للاختبار بلا عملية فرعية.
 */
export function createReport({
  log = console.log,
  error = console.error,
  setExitCode = (code) => {
    process.exitCode = code;
  },
} = {}) {
  const counts = { pass: 0, fail: 0, unproven: 0, errors: 0 };
  const entries = [];

  const record = ({ status, message }) => {
    counts[status] += 1;
    entries.push({ status, message });
    log(`  ${GLYPH[status]} ${message}`);
    if (status !== PASS) setExitCode(1);
    return status;
  };

  return {
    counts,
    entries,
    /** نتيجة فحص أمني واحد ({status, message} من دوالّ judge*). */
    check: record,
    pass: (message) => record({ status: PASS, message }),
    fail: (message) => record({ status: FAIL, message }),
    unproven: (message) => record({ status: UNPROVEN, message }),
    /**
     * عطل خارج الفحوص الأمنية: إعداد ناقص، فشل تطبيق ملف SQL، انقطاع التشغيل.
     * يُعدّ في `errors` لا في الفحوص — فلا يُضخّم «عدد الفحوص المُبلَّغة» ولا
     * يُخفي أن فحصاً لم يجرِ أصلاً — ويضبط كود الخروج كما يضبطه أي ❌.
     */
    error: (message) => {
      counts.errors += 1;
      entries.push({ status: FAIL, message });
      error(`  ✖ ${message}`);
      setExitCode(1);
    },
    note: (message) => log(`  ·  ${message}`),
    /**
     * ملاحظة بيئية لا تأكيد أمني — **لا تمسّ كود الخروج** عمداً.
     * إتاحة امتداد اختياري (pg_cron مثلاً) تختلف بين نسخة وأخرى وبين الجهاز
     * المحلي والنسخة المُدارة؛ ما هو **إلزامي** يفرضه
     * `create extension` في sql/001 فيفشل بصوت في الخطوة [3]. الخلط بينهما
     * يجعل الحارس يصيح بلا سبب، ثم يُتجاهَل صياحه حين يكون له سبب.
     */
    warn: (message) => log(`  ⚠  ${message}`),
  };
}

/**
 * يحوّل العدّادات إلى حكم واحد: سطور للقارئ، سطر للآلة، وكود خروج يطابقهما.
 *
 * النجاح شرطه أربعة معاً: لا فشل، ولا فحص غير مُثبَت، ولا عطل خارج الفحوص،
 * **و** أن تكون كل الفحوص المتوقّعة قد أبلغت. إسقاط الشرط الأخير يعيد الثغرة
 * من باب آخر: تشغيل لم يصل إلى الفحوص أصلاً يخرج «أخضر» بصفر فشل.
 */
export function summarize(counts, expected = SECURITY_CHECKS) {
  const pass = counts.pass ?? 0;
  const fail = counts.fail ?? 0;
  const unproven = counts.unproven ?? 0;
  const errors = counts.errors ?? 0;
  const reported = pass + fail + unproven;
  const missing = Math.max(0, expected - reported);
  const passed = fail === 0 && unproven === 0 && errors === 0 && missing === 0;
  const exitCode = passed ? 0 : 1;

  const lines = [
    "",
    `الخلاصة: ${pass} ناجح · ${fail} فاشل · ${unproven} غير مُثبَت · ${errors} عطل · ` +
      `${missing} لم يُبلَّغ (من ${expected} فحصاً أمنياً متوقّعاً)`,
  ];
  if (missing > 0) {
    lines.push(
      `         ${missing} فحصاً لم يجرِ إطلاقاً — وفحص لم يجرِ ليس فحصاً نجح.`,
    );
  }
  if (unproven > 0) {
    lines.push(
      "         ⛔ = جرى ولم يُثبت شيئاً (بيانات ناقصة). العلاج: `npm run db:seed`" +
        " ثم أعد التشغيل بـ --verify-only.",
    );
  }
  lines.push(
    passed
      ? "النتيجة: اجتاز. العزل مُثبَت على هذه النسخة."
      : "النتيجة: فشل — لا تُنشر ولا تُدخل بيانات حقيقية قبل حسم ما سبق.",
  );
  lines.push("");

  // سطر واحد ثابت الشكل للآلة: `grep -q 'result=PASS'` أو قراءة كود الخروج.
  // الحقول `key=value` بلا مسافات داخلها ليقرأها awk/cut بلا حيلة.
  const machine =
    `FOUMN_PROVISION_VERIFY result=${passed ? "PASS" : "FAIL"} ` +
    `checks=${reported}/${expected} pass=${pass} fail=${fail} unproven=${unproven} ` +
    `missing=${missing} errors=${errors} exit=${exitCode}`;

  return { passed, exitCode, reported, missing, lines, machine };
}

/**
 * [4أ] تسريب بين المستأجرين.
 *
 * ⚠️ التأكيد الأصلي (`partners <= 1`) يمرّ **فراغياً** بثلاث طرق: صفر مهام في
 * القاعدة، صفر مهام لهذا الشريك، أو صفر مهام لغيره. في الحالات الثلاث «شريك
 * واحد» صحيحة ولا تثبت أن السياسة تحجب شيئاً. فالحكم يسأل عن وجود الشيء
 * المفحوص قبل أن يحكم عليه.
 */
export function judgeTenantLeak(fixture, result) {
  if (result.error) {
    return { status: FAIL, message: `تسريب المستأجرين — تعذّر الفحص: ${result.error}` };
  }
  if (fixture.ownTasks === 0) {
    return {
      status: UNPROVEN,
      message:
        "تسريب المستأجرين — لا مهمة واحدة لأي شريك في القاعدة، فرؤية «شريك واحد» " +
        "لا تثبت حجباً.",
    };
  }
  if (fixture.foreignTasks === 0) {
    return {
      status: UNPROVEN,
      message:
        "تسريب المستأجرين — كل المهام تخصّ الشريك المفحوص، فلا شيء كان يمكن أن " +
        "يتسرّب إليه. الفحص بلا معنى دون مهام لشريك آخر.",
    };
  }
  const seen = result.rows[0] ?? { tasks: 0, partners: 0 };
  if (seen.partners > 1) {
    return { status: FAIL, message: `🔴 تسريب: الشريك يرى مهام ${seen.partners} شركاء` };
  }
  if (seen.tasks === 0) {
    return {
      status: FAIL,
      message:
        `المسار المشروع مكسور: الشريك يملك ${fixture.ownTasks} مهمة ويرى صفراً ` +
        "عبر partner_visible_tasks",
    };
  }
  return {
    status: PASS,
    message:
      `لا تسريب: ${seen.tasks} مهمة لشريك واحد، و${fixture.foreignTasks} مهمة لغيره محجوبة`,
  };
}

/**
 * [4ب/4ج] عمود حسّاس محجوب عن الشريك.
 *
 * لا يحتاج بيانات بذر ولا يمرّ فراغياً: Postgres يفحص امتياز العمود عند
 * **تخطيط** الاستعلام، قبل قراءة أي صف — فـ`permission denied` يأتي على جدول
 * فارغ كما يأتي على جدول ممتلئ، وغيابُه يعني أن السحب لم يُطبَّق.
 */
export function judgeHiddenColumn(label, result) {
  if (result.error?.includes("permission denied")) {
    return { status: PASS, message: `${label} محجوب عن الشريك` };
  }
  if (result.error) {
    return { status: FAIL, message: `${label} — خطأ غير متوقع: ${result.error}` };
  }
  return { status: FAIL, message: `🔴 الشريك يقرأ ${label}` };
}

/**
 * [4د] المنع بالتلقائي: طلب بلا دور (كما يصل من PostgREST) يرى صفر صفوف.
 *
 * ⚠️ صفرٌ على قاعدة بلا مهام ليس منعاً بل فراغاً — وهذا بالضبط أخطر أشكال
 * الأخضر الكاذب هنا، لأنه الفحص الذي تنصّ عليه المواصفة حرفياً. فوجود مهام
 * شرط لقبول الصفر دليلاً.
 */
export function judgeAnonymous(fixture, result) {
  if (result.error) {
    return { status: FAIL, message: `طلب بلا دور — تعذّر الفحص: ${result.error}` };
  }
  if (fixture.tasks === 0) {
    return {
      status: UNPROVEN,
      message:
        "طلب بلا دور يرى صفراً — لكن القاعدة بلا مهام أصلاً، فالصفر من فراغ " +
        "البيانات لا من المنع.",
    };
  }
  const rows = result.rows ?? [];
  const leaks = rows.filter((r) => r.n > 0);
  if (leaks.length > 0) {
    return {
      status: FAIL,
      message:
        `🔴 طلب بلا دور يرى ${leaks.map((l) => `${l.n} صفاً في ${l.view}`).join("، ")}` +
        " — المنع ليس هو الافتراض",
    };
  }
  return {
    status: PASS,
    message:
      `طلب بلا دور يرى صفر صفوف في ${rows.map((r) => r.view).join(" و")} ` +
      `رغم وجود ${fixture.tasks} مهمة — المنع هو الافتراض`,
  };
}

/**
 * [4هـ] المسار المشروع: العمليات ما زالت ترى ما تحتاجه.
 *
 * `n > 0` وحدها لا تكفي: رؤية مهمة واحدة من عشر تعني حجباً خاطئاً يمرّ أخضر.
 * فالمقارنة بعدد المهام الفعلي. وإن تغيّرت البيانات أثناء التشغيل، أعد
 * التشغيل — رقمان مطبوعان يجعلان السبب ظاهراً بدل أن يُخمَّن.
 */
export function judgeOpsPath(fixture, result) {
  if (result.error) {
    return { status: FAIL, message: `العمليات — تعذّر الفحص: ${result.error}` };
  }
  if (fixture.tasks === 0) {
    return {
      status: UNPROVEN,
      message: "لا مهام في القاعدة، فرؤية العمليات عبر host_ops_tasks لا تُثبت ولا تُنفى.",
    };
  }
  const n = result.rows?.[0]?.n ?? 0;
  if (n === 0) {
    return {
      status: FAIL,
      message: `العمليات لا ترى شيئاً رغم وجود ${fixture.tasks} مهمة — كُسر مسار مشروع`,
    };
  }
  if (n < fixture.tasks) {
    return {
      status: FAIL,
      message: `العمليات ترى ${n} من ${fixture.tasks} مهمة — host_ops_tasks يحجب عنها ما يجب أن تراه`,
    };
  }
  return { status: PASS, message: `العمليات ترى ${n} مهمة عبر host_ops_tasks` };
}

/**
 * يبني رابط دور التطبيق من رابط المالك.
 *
 * ⚠️ لاحقة المستأجر إلزامية: مجمّع Supabase (Supavisor) يقرأ معرّف المستأجر
 * **من اسم المستخدم** بصيغة `<role>.<tenant>`، ويردّ الاسم المجرّد بـ
 * ENOIDENTIFIER قبل بلوغ Postgres — فتفشل كل الاختبارات بخطأ اتصال لا بخطأ
 * صلاحيات، وهو إنذار كاذب مُضلِّل.
 *
 * ⚠️ والترميز إلزامي لا تجميلي (نفس درس `buildAppUrl` في pgtap.mjs): postgres.js
 * يفكّ ترميز بيانات الاعتماد بـ`decodeURIComponent`، ومُعيِّن `URL.password` في
 * Node **لا يمسّ `%`** — فكلمة مرور فيها `%20` تصل Postgres مسافةً، فيعود
 * `password authentication failed` بدل خطأ الصلاحيات المقصود. وبعد هذا الإصلاح
 * صار الإنذار الكاذب **قاتلاً** (كود 1)، فثمنه أغلى من قبل.
 */
export function buildAppUrl(ownerUrl, appPassword, role = "foumn_app") {
  const u = new URL(ownerUrl);
  const tenant = decodeURIComponent(u.username).split(".").slice(1).join(".");
  u.username = encodeURIComponent(tenant ? `${role}.${tenant}` : role);
  u.password = encodeURIComponent(appPassword ?? "");
  return u.toString();
}

/** يمحو كلمتَي مرور المالك ودور التطبيق من أي نصّ قبل طباعته. */
export function makeRedactor(secrets) {
  const real = (secrets ?? []).filter((s) => typeof s === "string" && s.length > 0);
  return (text) => {
    let out = String(text ?? "");
    for (const s of real) out = out.split(s).join("«محجوب»");
    // رابط اتصال كامل قد يتسرّب في رسائل المكتبة: امحُ كل ما بين `://` و`@`.
    return out.replace(/:\/\/[^\s@/]*@/g, "://«محجوب»@");
  };
}

/**
 * وسائط سطر الأوامر — صارمة عمداً.
 *
 * `--verify_only` أو `--verifyonly` كانت تمرّ بصمت فيشتغل **التطبيق الكامل**
 * (الخطوات 2 و3) على نسخة أراد صاحبها فحصها فقط. مطلب مكتوب خطأً يُبلَّغ عنه،
 * لا يُفسَّر تفسيراً آخر.
 */
export function parseArgs(argv = []) {
  const unknown = argv.filter((a) => a !== "--verify-only");
  if (unknown.length > 0) {
    throw new Error(`وسيط غير معروف: ${unknown.join(" ")} — الوسيط الوحيد المقبول --verify-only`);
  }
  return { verifyOnly: argv.includes("--verify-only") };
}

/* ══════════════════════════ ما دون هذا السطر: التشغيل ══════════════════════════ */

/** الاتصال الحقيقي. استيراد متأخّر: الملف يبقى قابلاً للاستيراد بلا قاعدة. */
async function connectPostgres(connectionString) {
  const { default: postgres } = await import("postgres");
  return postgres(connectionString, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });
}

/**
 * اتصال منفصل بدور التطبيق foumn_app.
 *
 * ⚠️ هذا ليس تفصيلاً: الاتصال الإداري مالك للجداول، والمالك **يتجاوز** امتيازات
 * الأعمدة وسياسات RLS. اختبار أمني يُجرى عبره يمرّ دائماً ويخفي الثغرة بدل
 * كشفها. فكل اختبار في الخطوة [4] يمرّ من هنا.
 */
function appConnection(url, appPassword, connect) {
  return connect(buildAppUrl(url, appPassword));
}

/** ينفّذ استعلاماً بدور تطبيقي منتحَل داخل معاملة، ويعيد النتيجة أو رسالة الخطأ. */
async function asRole(app, role, orgId, query, redact) {
  try {
    return await app.begin(async (tx) => {
      await tx`select set_config('app.role', ${role}, true)`;
      await tx`select set_config('app.org_id', ${orgId ?? ""}, true)`;
      return { rows: await tx.unsafe(query) };
    });
  } catch (e) {
    return { error: redact(e.message) };
  }
}

/**
 * طلب بلا أي دور — يحاكي ما يصل عبر PostgREST قبل أن يضبط التطبيق app.role.
 *
 * يفحص العرضين معاً في معاملة واحدة: المواصفة تطلب صفر صفوف من **كل** نوع سجلّ
 * مرتبط بدور، وفحص عرض واحد يترك الآخر بلا إثبات.
 */
async function asAnonymous(app, probes, redact) {
  try {
    return await app.begin(async (tx) => {
      const rows = [];
      for (const [view, query] of probes) {
        const [r] = await tx.unsafe(query);
        rows.push({ view, n: r.n });
      }
      return { rows };
    });
  } catch (e) {
    return { error: redact(e.message) };
  }
}

async function step1Inspect(sql, report, log) {
  log("\n[1] فحص النسخة");
  const [{ version }] = await sql`select version()`;
  report.note(version.split(",")[0]);

  const wanted = ["pg_cron", "pg_net", "pgcrypto", "pg_trgm"];
  const rows = await sql`
    select name, installed_version is not null as installed
    from pg_available_extensions where name = any(${wanted})`;
  for (const w of wanted) {
    const r = rows.find((x) => x.name === w);
    // ملاحظات بيئية لا تأكيدات أمنية — راجع تعليق warn() في createReport.
    if (!r) report.warn(`${w}: غير متاح على هذه النسخة`);
    else if (r.installed) report.note(`${w}: مثبّت`);
    else report.note(`${w}: متاح لكن غير مثبّت`);
  }
  if (!rows.some((r) => r.name === "pg_cron")) {
    report.warn("pg_cron غير متاح ⇒ الجدولة عبر GitHub Actions تنادي /api/cron/*");
  }
}

async function step2AppRole(sql, report, appPassword, log) {
  log("\n[2] دور التطبيق foumn_app");
  const [existing] = await sql`select 1 from pg_roles where rolname = 'foumn_app'`;
  const escaped = appPassword.replace(/'/g, "''");
  if (existing) {
    await sql.unsafe(`alter role foumn_app with login password '${escaped}'`);
    report.note("موجود — حُدِّثت كلمة المرور");
  } else {
    await sql.unsafe(`create role foumn_app login password '${escaped}'`);
    report.note("أُنشئ");
  }
  report.note("هذا هو الدور الذي يجب أن يشير إليه DATABASE_URL في التطبيق — لا postgres");
}

/**
 * حارس: ملفات sql/*.sql تضيف RLS ودوالّ و triggers **فوق جداول موجودة** — لا
 * تُنشئ الجداول. شكل الجداول يأتي من مخطط Drizzle عبر `drizzle-kit push`.
 * بدون هذا الحارس كان السكربت ينجح في 001 و002 ثم ينفجر عند 010 برسالة
 * `relation "organizations" does not exist` تاركاً النسخة في حالة وسطى.
 */
async function step2bRequireTables(sql, report) {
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
  report.note("الجداول موجودة — يمكن تطبيق السياسات فوقها");
}

async function step3ApplySql(sql, report, redact, log) {
  log("\n[3] تطبيق ملفات SQL");
  const files = readdirSync(sqlDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  // ⚠️ مجلد فارغ كان يعني حلقة لا تدور: صفر ملف مُطبَّق، صفر رسالة، وخروج 0.
  // «طبّقتُ كل الملفات» صادقة على العدم وكاذبة في المعنى.
  if (files.length === 0) {
    throw new Error(
      `لا ملفات .sql في ${sqlDir} — لا شيء طُبِّق. السياسات والدوالّ كلها تأتي من هناك.`,
    );
  }
  for (const f of files) {
    try {
      await sql.unsafe(readFileSync(join(sqlDir, f), "utf8"));
      report.note(`طُبِّق ${f}`);
    } catch (e) {
      throw new Error(`${f} — ${redact(e.message)}`);
    }
  }
  report.note(`${files.length} ملفاً مُطبَّقاً بالترتيب`);
}

/**
 * يقيس ما في القاعدة **قبل** الحكم على ما يراه الشريك.
 *
 * بلا هذا القياس تصير كل تأكيدات التجميع (`count`/`count distinct`) قابلة
 * للمرور الفراغي: صفر صفوف تُرضي «شريك واحد» و«صفر صفوف للمجهول» معاً.
 * ويختار للفحص **الشريك الأكثر مهامّ** لا الأقدم: الأقدم قد يكون بلا مهمة
 * واحدة، فيُهدر الفحص على شريك لا شيء عنده ليُحجب أو يتسرّب.
 */
async function measureFixture(sql) {
  const [probe] = await sql`
    select p.id, count(t.id)::int as own_tasks
      from partners p
      left join turnover_tasks t on t.partner_id = p.id
     group by p.id, p.created_at
     order by count(t.id) desc, p.created_at
     limit 1`;
  const partnerId = probe?.id ?? null;
  const [totals] = await sql`
    select
      (select count(*)::int from partners) as partners,
      (select count(*)::int from turnover_tasks) as tasks,
      (select count(*)::int from turnover_tasks
        where partner_id is distinct from ${partnerId}::uuid) as foreign_tasks`;
  return {
    partnerId,
    ownTasks: probe?.own_tasks ?? 0,
    partners: totals.partners,
    tasks: totals.tasks,
    foreignTasks: totals.foreign_tasks,
  };
}

async function step4Security(sql, report, { url, appPassword, connect, redact, log }) {
  log("\n[4] الاختبارات الأمنية (بدور foumn_app، لا بالمالك)");

  const fixture = await measureFixture(sql);
  report.note(
    `مادة الفحص: ${fixture.partners} شريك · ${fixture.tasks} مهمة · ` +
      `${fixture.ownTasks} للشريك المفحوص · ${fixture.foreignTasks} لغيره`,
  );
  if (fixture.tasks === 0 || fixture.partners === 0) {
    // ⚠️ هنا كان `return` وخروج 0: نسخة بلا بذر «تجتاز» بلا أن يُفحص فيها شيء.
    // الآن لا نعود — فحصا الأعمدة (ب، ج) يُثبتان على قاعدة فارغة (الامتياز
    // يُفحص عند التخطيط)، والثلاثة الباقية تُسجَّل ⛔ لا ✅، والخروج 1.
    report.note(
      "بيانات البذر ناقصة — ما لا يمكن إثباته سيُسجَّل ⛔. شغّل `npm run db:seed` " +
        "ثم أعد التشغيل بـ --verify-only.",
    );
  }

  const app = await appConnection(url, appPassword, connect);
  try {
    // أ. تسريب بين المستأجرين
    report.check(
      judgeTenantLeak(
        fixture,
        await asRole(
          app,
          "partner_admin",
          fixture.partnerId,
          "select count(*)::int as tasks, count(distinct partner_id)::int as partners from partner_visible_tasks",
          redact,
        ),
      ),
    );

    // ب. سعر المضيف مخفي عن الشريك
    report.check(
      judgeHiddenColumn(
        "سعر المضيف",
        await asRole(
          app,
          "partner_admin",
          fixture.partnerId,
          "select max(price_total_halalas) from turnover_tasks",
          redact,
        ),
      ),
    );

    // ج. كود الدخول المشفّر
    report.check(
      judgeHiddenColumn(
        "كود الدخول المشفّر",
        await asRole(
          app,
          "partner_admin",
          fixture.partnerId,
          "select access_secret_encrypted from properties limit 1",
          redact,
        ),
      ),
    );

    // د. المنع بالتلقائي — طلب بلا دور (كما يصل عبر PostgREST)
    report.check(
      judgeAnonymous(
        fixture,
        await asAnonymous(
          app,
          [
            ["partner_visible_tasks", "select count(*)::int as n from partner_visible_tasks"],
            ["host_ops_tasks", "select count(*)::int as n from host_ops_tasks"],
          ],
          redact,
        ),
      ),
    );

    // هـ. المضيف/العمليات ما زالا يريان ما يحتاجانه
    report.check(
      judgeOpsPath(
        fixture,
        await asRole(app, "ops", null, "select count(*)::int as n from host_ops_tasks", redact),
      ),
    );
  } finally {
    await app.end({ timeout: 5 });
  }
}

/**
 * حلقة التشغيل كاملة، وتعيد **كود الخروج**.
 *
 * كل ما يلامس العالم الخارجي محقون (`env`, `argv`, `connect`, `log`, `error`):
 * كود الخروج هو منتج هذا السكربت، فلا يجوز أن يبقى بلا تغطية لأنه محبوس في
 * دالة غير مصدَّرة.
 */
export async function run({
  env = process.env,
  argv = [],
  connect = connectPostgres,
  log = console.log,
  error = console.error,
  setExitCode = (code) => {
    process.exitCode = code;
  },
} = {}) {
  const report = createReport({ log, error, setExitCode });
  const finish = () => {
    const s = summarize(report.counts);
    for (const line of s.lines) log(line);
    log(s.machine);
    // كود الخروج يُضبط هنا أيضاً لا في `fail()` وحدها: تشغيل بلا أي فشل مُسجَّل
    // لكنه لم يبلغ كل الفحوص يجب أن يخرج بـ1 كذلك.
    setExitCode(s.exitCode);
    return s.exitCode;
  };

  let verifyOnly = false;
  try {
    ({ verifyOnly } = parseArgs(argv));
  } catch (e) {
    report.error(e.message);
    return finish();
  }

  // DIRECT_URL أولاً: عُرف المستودع (‏.env.example) يضع منفذ المعاملات 6543 في
  // DATABASE_URL للتطبيق، والجلسة المباشرة 5432 في DIRECT_URL للهجرات. قراءة
  // DATABASE_URL وحدها كانت تُخرج السكربت بخطأ فور تحميل .env الصحيح.
  const url = env.DIRECT_URL ?? env.DATABASE_URL;
  const appPassword = env.FOUMN_APP_PASSWORD;

  if (!url) {
    report.error("لا DIRECT_URL ولا DATABASE_URL مضبوط. راجع رأس هذا الملف.");
    return finish();
  }
  if (!appPassword) {
    // مطلوبة حتى مع --verify-only: الاختبارات الأمنية لا معنى لها إلا باتصال
    // بدور التطبيق. الاتصال كمالك يتجاوز امتيازات الأعمدة فيعطي إنذاراً كاذباً.
    report.error("FOUMN_APP_PASSWORD غير مضبوط (كلمة مرور دور التطبيق).");
    return finish();
  }

  let ownerPassword = "";
  let parsedPort = "";
  try {
    const parsed = new URL(url);
    // كلمة مرور المالك تأتي **داخل** الرابط؛ لولا إدراجها في الحاجب لطُبعت كما
    // هي في أي رسالة خطأ من المكتبة تذكرها.
    ownerPassword = decodeURIComponent(parsed.password);
    parsedPort = parsed.port || "5432";
  } catch {
    report.error("رابط الاتصال غير صالح كـURL — راجع DIRECT_URL (لا تُدرج الرابط في أي رسالة).");
    return finish();
  }
  const redact = makeRedactor([appPassword, ownerPassword]);

  // فحص إيجابي للمنفذ لا بحث نصّي: بحث `includes(":6543")` يمرّر أي منفذ آخر
  // خاطئ بصمت، ويتعثّر بكلمة مرور تصادف أن تحوي السلسلة نفسها.
  if (parsedPort !== "5432") {
    report.error(
      `المنفذ ${parsedPort} غير صالح للهجرات. استخدم 5432 (session) لا ${parsedPort}` +
        (parsedPort === "6543" ? " (transaction pool)." : "."),
    );
    return finish();
  }

  let sql;
  try {
    sql = await connect(url);
  } catch (e) {
    report.error(`تعذّر فتح اتصال المالك: ${redact(e.message)}`);
    return finish();
  }

  try {
    await step1Inspect(sql, report, log);
    if (!verifyOnly) {
      await step2AppRole(sql, report, appPassword, log);
      await step2bRequireTables(sql, report);
      await step3ApplySql(sql, report, redact, log);
    }
    await step4Security(sql, report, { url, appPassword, connect, redact, log });
  } catch (e) {
    // ⚠️ الاستثناء لا يُنهي التقرير بل يدخله: الفحوص التي لم تُبلَّغ تظهر في
    // `missing`، فلا يبدو التشغيل المقطوع تشغيلاً بلا فشل.
    report.error(`توقّف التشغيل قبل اكتمال الفحوص: ${redact(e.message)}`);
  } finally {
    await sql.end({ timeout: 5 });
  }

  return finish();
}

// التشغيل فقط حين يُستدعى الملف مباشرةً — الاستيراد في اختبار وحدة لا يتصل بشيء.
const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  process.exitCode = await run({ env: process.env, argv: process.argv.slice(2) });
}
