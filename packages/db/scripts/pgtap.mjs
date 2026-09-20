#!/usr/bin/env node
/**
 * مرفاع إثبات pgTAP — يشغّل حزمة `tests/pgtap/*.sql` **بدور التطبيق** ويخرج
 * بكود غير صفري عند أي فشل.
 *
 * ⚠️ لماذا بدور التطبيق لا بالمالك:
 *   Postgres يعفي **مالك الجدول** من Row-Level Security افتراضياً. حزمة تُشغَّل
 *   بدور المالك (أو `postgres`) تمرّ كل تأكيدات العزل فيها **فراغياً** — لا
 *   تلمس سياسة واحدة. اختبار أخضر في هذه الحالة أسوأ من لا اختبار: يعطي ثقة
 *   كاذبة. فالمرفاع يبني اتصالاً منفصلاً بدور `foumn_app` تماماً كما تفعل
 *   `appConnection()` في `provision.mjs`، و`999_harness_selfcheck.sql` يؤكّد
 *   على القاعدة نفسها أن الدور الجاري ليس مالكاً.
 *
 *   ولأن الثقة الكاذبة هي الخطر نفسه، فالحارسان **قاتلان لا تحذيران**:
 *   اختلاف الدور عن `foumn_app` يوقف التشغيل بكود 1، و`--file` يُلحق
 *   `999_harness_selfcheck.sql` بأي اختيار غير فارغ — فلا يوجد مسار يُخرج
 *   «أخضر» دون أن يكون قد سأل القاعدة: هل هذا الدور خاضع لـRLS أصلاً؟
 *
 * ⚠️ لماذا لاحقة المستأجر إلزامية:
 *   مجمّع Supabase (Supavisor) يقرأ معرّف المستأجر **من اسم المستخدم** بصيغة
 *   `<role>.<tenant>`. اسم الدور مجرّداً يُردّ بـ`ENOIDENTIFIER` قبل بلوغ
 *   Postgres، فتفشل كل الاختبارات بخطأ اتصال لا بخطأ صلاحيات — إنذار كاذب.
 *   فإن كان المستخدم الإداري `postgres.ibrahim` صار دور التطبيق
 *   `foumn_app.ibrahim`.
 *
 * التشغيل:
 *   $env:DIRECT_URL         = "postgres://postgres.<tenant>:<pass>@<host>:5432/postgres"
 *   $env:FOUMN_APP_PASSWORD = "<كلمة مرور دور التطبيق>"
 *   npm run test:rls --workspace=@foumn/db
 *   npm run test:rls --workspace=@foumn/db -- --file 010_rls   # ملف واحد + التحقّق
 *
 * التحقّق من المرفاع نفسه (يجب أن **يفشل**):
 *   $env:FOUMN_PGTAP_SELFCHECK = "1"; npm run test:rls --workspace=@foumn/db
 *
 * ⚠️ استثناء واحد مقصود — اتصال المالك **لتحميل المساعدات فقط**:
 *   `tests/pgtap/000_helpers.sql` يُعرّف `test_as_ops()`/`test_as()` بـ
 *   `create or replace function` على مخطط `public`، ودور التطبيق **ممنوع من
 *   CREATE هناك** (مُقاس على النسخة: `permission denied for schema public`).
 *   وكان المرفاع يشغّل كل شيء بدور التطبيق، فالمساعدات لا تُحمَّل أبداً وتفشل
 *   خمسة ملفات من ستة بـ`function test_as_ops() does not exist`: خمسة أعراض
 *   لسبب واحد لا يظهر في أيٍّ منها.
 *
 *   فالمرفاع يفتح اتصالاً بـ`DIRECT_URL` **كما هو** (بلا تبديل الدور)، يحمّل
 *   به المساعدات وحدها، ثم **يغلقه قبل** فتح اتصال الحزمة. لا ملف اختبار واحد
 *   يمرّ من هذا الاتصال — ولو مرّ لمرّ فراغياً، فالمالك معفى من RLS. والحارسان
 *   القاتلان يبقيان على حالهما: اتصال الحزمة وحده هو ما يُفحَص دوره، وهو وحده
 *   ما تُشغَّل عليه الملفات.
 *
 *   وإن تعذّر فتح اتصال المالك أو فشل التحميل، **توقّف** المرفاع برسالة تسمّي
 *   السبب — لا يُكمل بلا مساعدات فيُنتج الأعراض الخمسة المُضلِّلة من جديد.
 *
 * المتطلّب السابق الوحيد على النسخة: `create extension if not exists pgtap;`
 * بدور المالك. المرفاع يتحقّق منه ويوقف التشغيل برسالة واضحة إن غاب.
 *
 * ⚠️ لا يطبع أي سرّ: كل رسالة تمرّ عبر redact() قبل الطباعة.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const testsDir = resolve(here, "..", "tests", "pgtap");

/** الدور الذي **يخضع** لـRLS — نقيض المالك المعفى منه. */
const APP_ROLE = "foumn_app";

/**
 * ملفات `000_*` ليست اختبارات: لا `plan()` ولا `finish()` فيها، وهي تُعرّف دوالّ
 * مساعدة تنادِيها كل ملفات الحزمة. لو شُغِّلت ضمن الحزمة بدور التطبيق لفشلت
 * بخطأ صلاحيات لا علاقة له بأي سياسة — فهي تُحمَّل باتصال المالك قبلها.
 */
const HELPER_PREFIX = "000_";

/** للرسائل: الملف الذي يعرفه القارئ بالاسم، لا بالبادئة. */
const HELPER_FILE = "000_helpers.sql";

/**
 * يبني رابط اتصال بدور التطبيق من رابط المالك: يستبدل اسم الدور **مع الحفاظ
 * على لاحقة المستأجر**، ويضع كلمة مرور دور التطبيق.
 *
 * ⚠️ الترميز إلزامي لا تجميلي:
 *   postgres.js يفكّ ترميز بيانات الاعتماد بـ`decodeURIComponent` (`parseUrl`
 *   في `node_modules/postgres/src/index.js`). ومُعيِّن `URL.password` في Node
 *   يُرمّز المسافة والمحارف ذات المعنى في الـURL لكنه **لا يمسّ `%`** — فكلمة
 *   مرور `a%20b%73c` تُكتب كما هي ثم تصل Postgres `a bsc`. النتيجة
 *   `password authentication failed`: خطأ اتصال مُضلِّل بدل خطأ صلاحيات، وهو
 *   بالضبط الإنذار الكاذب الذي يحذّر منه رأس هذا الملف. فالترميز هنا يجعل
 *   الرحلة (ترميز ← فكّ ترميز) محايدة مهما كانت كلمة المرور.
 */
export function buildAppUrl(ownerUrl, appPassword, role = APP_ROLE) {
  if (!ownerUrl) throw new Error("رابط الاتصال فارغ — اضبط DIRECT_URL (أو DATABASE_URL).");
  let u;
  try {
    u = new URL(ownerUrl);
  } catch {
    // لا نُدرج الرابط في الرسالة: قد يحمل كلمة مرور.
    throw new Error("رابط الاتصال غير صالح كـURL — راجع DIRECT_URL.");
  }
  const tenant = decodeURIComponent(u.username).split(".").slice(1).join(".");
  // `encodeURIComponent` لا يمسّ `.` ولا `_`، فاسم الدور ولاحقة المستأجر
  // يبقيان مقروءين، ويُرمَّز فقط ما يلزم ترميزه.
  u.username = encodeURIComponent(tenant ? `${role}.${tenant}` : role);
  u.password = encodeURIComponent(appPassword ?? "");
  return u.toString();
}

/**
 * مجمّع المعاملات (6543) يبدّل الجلسة الخلفية بين العبارات، فيضيع `set_config`
 * على مستوى الجلسة الذي يحمل مفتاح التحقّق — والحزمة تعتمد عليه. فحص إيجابي
 * على المنفذ المُفكَّك لا بحث نصّي: `includes(":6543")` يتعثّر بكلمة مرور
 * تصادف أن تحوي السلسلة نفسها.
 */
export function assertNotTransactionPooler(url) {
  const port = new URL(url).port;
  if (port === "6543") {
    throw new Error(
      "المنفذ 6543 هو مجمّع المعاملات — يبدّل الجلسة بين العبارات فتضيع إعدادات " +
        "الجلسة التي تحتاجها الحزمة. استخدم منفذ الجلسة 5432 (DIRECT_URL).",
    );
  }
}

/**
 * ملف التحقّق من المرفاع. يسأل القاعدة نفسها «هل الدور الجاري خاضع لـRLS
 * أصلاً؟» — فبدونه لا معنى لأي نتيجة خضراء في الحزمة.
 */
const SELFCHECK_FILE = "999_harness_selfcheck.sql";

/**
 * يختار ملفات الاختبار بالترتيب المعجمي، ويستبعد المساعدات وغير ‎.sql.
 *
 * `--file` **لا يُسقط** ملف التحقّق: تشغيل `--file 010` وحده كان يترك الحزمة بلا
 * أي فحص للدور، فيخرج أخضر بكود 0 وهو لم يلمس سياسة واحدة — وهي الثقة الكاذبة
 * التي وُجد المرفاع ليمنعها. أما اختيار لا يطابق شيئاً فيبقى فارغاً: مطلب مكتوب
 * خطأً يجب أن يُبلَّغ عنه، لا أن يُستبدل بملف لم يطلبه أحد.
 */
export function selectTestFiles(names, only) {
  const files = [...names]
    .filter((n) => n.endsWith(".sql") && !n.startsWith(HELPER_PREFIX))
    .sort();
  if (!only) return files;
  const picked = files.filter((n) => n === only || n === `${only}.sql` || n.startsWith(only));
  if (picked.length === 0) return picked;
  if (!picked.includes(SELFCHECK_FILE) && files.includes(SELFCHECK_FILE)) {
    picked.push(SELFCHECK_FILE);
  }
  return picked;
}

/**
 * القائمة المقابلة لـ`selectTestFiles`: ما يُحمَّل **بدور المالك** قبل الحزمة.
 *
 * القائمتان متتامّتان لا متداخلتان، وهذا هو المقصود: كلٌّ تُنفَّذ باتصال مختلف
 * وصلاحية مختلفة. تسرّب ملف من هنا إلى هناك يعني ملف مساعدات يفشل بـ
 * `permission denied`؛ والعكس يعني ملف اختبار يمرّ **فراغياً** بدور المالك.
 *
 * `--file` لا يمسّ هذه القائمة: المساعدات شرط لتشغيل أي ملف مهما كان الاختيار.
 */
export function selectHelperFiles(names) {
  return [...names].filter((n) => n.endsWith(".sql") && n.startsWith(HELPER_PREFIX)).sort();
}

/**
 * يسطّح ما يعيده postgres.js إلى سطور TAP.
 *
 * في البروتوكول البسيط (`.simple()`) تعيد المكتبة مصفوفة نتائج لكل عبارة
 * تُرجع صفوفاً، وكل صف كائن بعمود نصّي واحد. ودوالّ pgTAP تضع سطر النتيجة
 * **وتشخيصه** داخل القيمة نفسها مفصولين بأسطر جديدة — فالفصل على `\n` ضروري.
 */
export function rowsToTapLines(result) {
  const out = [];
  const visit = (node) => {
    if (node === null || node === undefined) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (typeof node === "string") {
      out.push(...node.split("\n"));
      return;
    }
    if (typeof node === "object") {
      for (const value of Object.values(node)) {
        if (typeof value === "string") out.push(...value.split("\n"));
      }
    }
  };
  visit(result);
  return out;
}

const TAP_RESULT = /^(not\s+)?ok\b[ \t]*(\d+)?(.*)$/;
const TAP_PLAN = /^1\.\.(\d+)\s*$/;
const TAP_DIRECTIVE = /^\s*(skip|todo)\b\s*(.*)$/i;

/**
 * يفسّر مخرجات TAP: يعدّ `ok` و`not ok`، ويجمع تشخيص كل فشل.
 *
 * `ok` ينظر إلى ثلاثة أشياء لا إلى واحد: لا فشل، **و** خطة موجودة، **و** عدد
 * الاختبارات يطابقها. ملف انقطع في منتصفه يُخرج `ok` لكل ما سبق الانقطاع —
 * ولولا فحص الخطة لعُدّ نجاحاً كاملاً.
 */
export function parseTap(tapText) {
  const lines = String(tapText ?? "").split(/\r?\n/);
  const results = [];
  let plan = null;
  let last = null;

  for (const raw of lines) {
    const line = raw.trimEnd();
    const planMatch = TAP_PLAN.exec(line.trim());
    if (planMatch) {
      plan = Number(planMatch[1]);
      last = null;
      continue;
    }
    if (line.trimStart().startsWith("#")) {
      if (last && !last.ok) last.diagnostics.push(line.trim());
      continue;
    }
    const m = TAP_RESULT.exec(line.trim());
    if (!m) continue;

    const rest = m[3] ?? "";
    // pgTAP يهرّب `#` داخل الوصف بـ`\#`، فالفاصل هو أول `#` غير مهرَّب.
    const hashAt = rest.search(/(?<!\\)#/);
    const head = hashAt === -1 ? rest : rest.slice(0, hashAt);
    const tail = hashAt === -1 ? "" : rest.slice(hashAt + 1);
    const directiveMatch = TAP_DIRECTIVE.exec(tail);

    const entry = {
      ok: !m[1],
      number: m[2] ? Number(m[2]) : results.length + 1,
      name: head.replace(/^\s*-\s*/, "").trim().replace(/\\#/g, "#"),
      directive: directiveMatch ? directiveMatch[1].toLowerCase() : null,
      directiveReason: directiveMatch ? directiveMatch[2].trim() : null,
      diagnostics: [],
    };
    results.push(entry);
    last = entry;
  }

  const failures = results.filter((r) => !r.ok);
  const skipped = results.filter((r) => r.directive === "skip").length;
  const planMismatch =
    plan !== null && plan !== results.length ? { planned: plan, ran: results.length } : null;

  return {
    plan,
    results,
    failures,
    passed: results.length - failures.length,
    failed: failures.length,
    skipped,
    planMismatch,
    ok: failures.length === 0 && plan !== null && results.length > 0 && planMismatch === null,
  };
}

/**
 * يشغّل قائمة ملفات ويعيد عدد الفاشلة منها.
 *
 * منفّذ SQL محقون (`runSql`) لا مستورد: هذا ما يجعل جوهر المهمة — «يخرج بكود
 * غير صفري عند أي فشل» — قابلاً للإثبات باختبار وحدة بلا قاعدة حيّة.
 *
 * يواصل بقية الملفات بعد فشل واحد: تقرير يسمّي كل الملفات الفاشلة أنفع من
 * تقرير يتوقّف عند أوّلها.
 */
export async function runSuite({
  files,
  readFile,
  runSql,
  rollback = async () => {},
  log = console.log,
  redact = (x) => String(x ?? ""),
}) {
  const ok = (m) => log(`  ✅ ${m}`);
  const bad = (m) => log(`  ❌ ${m}`);
  const info = (m) => log(`  ·  ${m}`);

  let failedFiles = 0;
  for (const file of files) {
    let lines;
    try {
      // القراءة **داخل** الـtry: خطأ قراءة واحد كان يُنهي الحلقة كلها، فتضيع
      // بقية الملفات — ومنها ملف التحقّق المُلحَق في آخر القائمة.
      const text = readFile(file);
      lines = rowsToTapLines(await runSql(text, file));
    } catch (e) {
      // الرسالة تغطّي القراءة والتنفيذ معاً، فلا تدّعي «خطأ SQL» على خطأ قراءة.
      bad(`${file} — توقّف بخطأ: ${redact(e.message)}`);
      failedFiles += 1;
      // العبارة انقطعت داخل `begin;`، فالمعاملة عالقة في حالة فاشلة والملف
      // التالي سيفشل بـ"current transaction is aborted" بلا سبب ظاهر.
      await rollback();
      continue;
    }

    const r = parseTap(lines.join("\n"));
    if (r.ok) {
      ok(`${file} — ${r.passed}/${r.results.length}${r.skipped ? ` (${r.skipped} متخطّى)` : ""}`);
      continue;
    }

    failedFiles += 1;
    bad(`${file} — ${r.failed} فشل من ${r.results.length}`);
    if (r.plan === null) info("لا سطر خطة (1..N) — الملف لا يستدعي plan() أو انقطع قبله");
    if (r.results.length === 0) info("لا مخرجات TAP إطلاقاً");
    if (r.planMismatch) {
      info(`الخطة ${r.planMismatch.planned} والمنفَّذ ${r.planMismatch.ran} — انقطع الملف`);
    }
    for (const f of r.failures) {
      log(`       ↳ not ok ${f.number} — ${redact(f.name)}`);
      for (const d of f.diagnostics) log(`         ${redact(d)}`);
    }
  }

  return { failedFiles };
}

/**
 * يحمّل ملفات المساعدات باتصال المالك. نقيض `runSuite` في ثلاثة أشياء:
 *
 *   1. **لا يُفسَّر كـTAP**: لا `plan()` في هذه الملفات ولا نتائج لتُعدّ.
 *   2. **لا يواصل بعد فشل**: المساعدات شرط لكل ما بعدها، ومواصلة الحزمة بدونها
 *      تُنتج خمسة أخطاء `does not exist` — أعراضاً تُخفي سببها.
 *   3. **يُلحق اسم الملف بالخطأ**: رسالة Postgres الخام
 *      (`permission denied for schema public`) لا تقول أي ملف سبّبها، وهذا
 *      الفرق بين تقرير يُصلَح وتقرير يُخمَّن.
 *
 * `runSql` محقون كما في `runSuite` — للسبب نفسه: يجعل السلوك قابلاً للإثبات
 * باختبار وحدة بلا قاعدة حيّة.
 */
export async function loadHelpers({ files, readFile, runSql, log = () => {} }) {
  for (const file of files) {
    try {
      // القراءة داخل الـtry: خطأ قراءة هنا لا يقلّ إرباكاً عن خطأ تنفيذ.
      await runSql(readFile(file), file);
    } catch (e) {
      throw new Error(`${file}: ${e.message}`);
    }
    log(file);
  }
}

/* ────────────────────────── ما دون هذا السطر: التشغيل ────────────────────────── */

/** يمحو كلمتَي مرور المالك ودور التطبيق من أي نصّ قبل طباعته. */
function makeRedactor(secrets) {
  const real = secrets.filter((s) => typeof s === "string" && s.length > 0);
  return (text) => {
    let out = String(text ?? "");
    for (const s of real) out = out.split(s).join("«محجوب»");
    // رابط اتصال كامل قد يتسرّب في رسائل المكتبة: امحُ كل ما بين `://` و`@`.
    return out.replace(/:\/\/[^\s@/]*@/g, "://«محجوب»@");
  };
}

function parseArgs(argv) {
  const i = argv.indexOf("--file");
  if (i === -1) return { only: undefined };
  const value = argv[i + 1];
  if (!value || value.startsWith("--")) {
    throw new Error("‎--file يحتاج اسم ملف، مثل: --file 010_rls");
  }
  return { only: value };
}

/** الاتصال الحقيقي. استيراد متأخّر: الملف يبقى قابلاً للاستيراد بلا قاعدة. */
async function connectPostgres(url) {
  const { default: postgres } = await import("postgres");
  return postgres(url, {
    max: 1, // إلزامي: postgres.js يرفض `begin;` الخام على تجمّع أكبر من واحد.
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });
}

/**
 * حلقة التشغيل كاملة، وتعيد **كود الخروج**.
 *
 * كل ما يلامس العالم الخارجي محقون (`env`, `connect`, `listFiles`, `readFile`,
 * `log`, `error`): كود الخروج هو منتج هذا المرفاع — مرفاع يبلّغ عن الفشل ثم
 * يخرج بصفر لا يكسر أي بناء — فلا يجوز أن يبقى بلا تغطية لأنه محبوس في دالة
 * غير مصدَّرة. الاختبارات تقود هذه الحلقة كاملة بلا قاعدة حيّة.
 */
export async function run({
  env = process.env,
  argv = [],
  connect = connectPostgres,
  listFiles = () => readdirSync(testsDir),
  readFile = (f) => readFileSync(join(testsDir, f), "utf8"),
  log = console.log,
  error = console.error,
} = {}) {
  const info = (m) => log(`  ·  ${m}`);
  const { only } = parseArgs(argv);

  const ownerUrl = env.DIRECT_URL ?? env.DATABASE_URL;
  const appPassword = env.FOUMN_APP_PASSWORD;
  if (!ownerUrl) {
    error("✖ لا DIRECT_URL ولا DATABASE_URL مضبوط. راجع رأس هذا الملف.");
    return 1;
  }
  if (!appPassword) {
    error(
      `✖ FOUMN_APP_PASSWORD غير مضبوط. الحزمة لا تُشغَّل بالمالك — المالك معفى من RLS ` +
        `فتمرّ كل تأكيدات العزل فراغياً.`,
    );
    return 1;
  }

  // كلمة مرور المالك تأتي **داخل** DIRECT_URL؛ لولا إدراجها هنا لطُبعت كما هي
  // في أي رسالة خطأ من المكتبة تذكرها. الوعد في الرأس «لا يطبع أي سرّ» يشمل
  // السرّين. استخراجها لا يفشل التشغيل: رابط غير صالح يُبلَّغ عنه بعد سطرين.
  let ownerPassword = "";
  try {
    ownerPassword = decodeURIComponent(new URL(ownerUrl).password);
  } catch {
    /* رابط غير صالح — `buildAppUrl` يتكفّل برسالة مفهومة بعد قليل. */
  }
  const redact = makeRedactor([appPassword, ownerPassword]);

  // `buildAppUrl` أولاً: هو من يملك رسالة «رابط غير صالح» المفهومة. لو سبقه
  // `assertNotTransactionPooler` لخرج المستخدم بـ`TypeError: Invalid URL` خام.
  const appUrl = buildAppUrl(ownerUrl, appPassword);
  assertNotTransactionPooler(ownerUrl);

  // نداء واحد لـ`listFiles`: القائمتان (اختبارات/مساعدات) وجهان لمجلد واحد،
  // وقراءته مرتين تفتح باب تباين بينهما لا مبرّر له.
  const names = listFiles();
  const files = selectTestFiles(names, only);
  const helperFiles = selectHelperFiles(names);
  if (files.length === 0) {
    error(
      only
        ? `✖ لا ملف اختبار يطابق --file ${only} في ${testsDir}`
        : `✖ لا ملفات اختبار في ${testsDir}`,
    );
    return 1;
  }

  // ⚠️ غياب ملف التحقّق حالة فشل لا حالة تخطٍّ: بدونه تخرج الحزمة خضراء بكود 0
  // وهي لم تسأل القاعدة ولو مرة واحدة «هل هذا الدور خاضع لـRLS؟». إعادة تسمية
  // الملف أو حذفه كانت تُسقط الحارس بصمت — وصمت الحارس أخطر من صياحه.
  if (!files.includes(SELFCHECK_FILE)) {
    error(
      `✖ ${SELFCHECK_FILE} غير موجود في ${testsDir}.\n` +
        `     هو الملف الذي يثبت أن الدور الجاري خاضع لـRLS أصلاً — وبدونه أي\n` +
        `     نتيجة خضراء في هذه الحزمة بلا قيمة. أعده قبل التشغيل.`,
    );
    return 1;
  }

  // ⚠️ غياب المساعدات حالة فشل **قبل** أي اتصال: بدونها تفشل كل ملفات الحزمة
  // بـ`function test_as_ops() does not exist` — خمسة أعراض لسبب واحد لا يظهر
  // في أيٍّ منها. التوقّف هنا يسمّي السبب مرة واحدة بدل أن يُخفيه خمس مرات.
  if (helperFiles.length === 0) {
    error(
      `✖ ${HELPER_FILE} غير موجود في ${testsDir}.\n` +
        `     هو من يُعرّف test_as_ops()/test_as() اللتين تنادِيهما كل ملفات الحزمة،\n` +
        `     فبدونه تفشل جميعها بـ«function test_as_ops() does not exist». أعده\n` +
        `     قبل التشغيل.`,
    );
    return 1;
  }

  // ───── اتصال المالك: لتحميل المساعدات وحدها، ثم يُغلق فوراً (راجع الرأس) ─────
  //
  // بـ`ownerUrl` كما جاء من البيئة، بلا `buildAppUrl`: تبديل الدور هنا يعيدنا
  // إلى `permission denied for schema public` بعينه.
  let ownerSql;
  try {
    ownerSql = await connect(ownerUrl);
  } catch (e) {
    error(
      `✖ تعذّر فتح اتصال المالك لتحميل ${HELPER_FILE}: ${redact(e.message)}\n` +
        `     المساعدات تُعرَّف بـcreate function على مخطط public، و«${APP_ROLE}» ممنوع\n` +
        `     من CREATE هناك — فلا سبيل لتحميلها إلا باتصال المالك (DIRECT_URL).\n` +
        `     المرفاع يتوقّف هنا: المواصلة بلا مساعدات تُنتج خطأ «does not exist»\n` +
        `     في كل ملف، وهو عَرَض يُخفي سببه.`,
    );
    return 1;
  }

  try {
    const [whoOwner] = await ownerSql`select current_user as role`;
    // ⚠️ تثبيت المخطط لا تجميل: `search_path` الافتراضي يبدأ بـ`"$user"`، فلو
    // وُجد مخطط باسم مستخدم المالك لهبطت الدوال فيه — ودور التطبيق لا يبحث
    // هناك، فتعود «does not exist» بعينها رغم نجاح التحميل ظاهرياً.
    await ownerSql`select set_config('search_path', 'public', false)`;
    // DIRECT_URL يشير إلى دور التطبيق = لا CREATE على public = الفشل نفسه من
    // باب آخر. تسمية المتغيّر والدور أنفع من `permission denied` خام.
    if (whoOwner.role === APP_ROLE) {
      error(
        `✖ DIRECT_URL يتصل بدور «${whoOwner.role}» — وهو دور التطبيق نفسه، ولا يملك\n` +
          `     CREATE على مخطط public فلا يستطيع تحميل ${HELPER_FILE}. اضبط DIRECT_URL\n` +
          `     على مستخدم المالك/الإدارة، وكلمة مرور دور التطبيق في FOUMN_APP_PASSWORD.`,
      );
      return 1;
    }

    await loadHelpers({
      files: helperFiles,
      readFile,
      // `.simple()` إلزامي: ملف المساعدات عدّة عبارات في نصّ واحد.
      runSql: (text) => ownerSql.unsafe(text).simple(),
    });
    info(`المساعدات محمَّلة بدور «${whoOwner.role}»: ${helperFiles.join("، ")}`);
  } catch (e) {
    error(
      `✖ فشل تحميل مساعدات الاختبار بدور المالك — ${redact(e.message)}\n` +
        `     الحزمة كلها تنادي test_as_ops()/test_as()، فلا معنى لتشغيلها بدونها.\n` +
        `     المرفاع يتوقّف بدل أن يُخرج خطأ «does not exist» في كل ملف.`,
    );
    return 1;
  } finally {
    // ⚠️ يُغلق **قبل** فتح اتصال الحزمة: لا شيء بعد هذه النقطة يمسّ قاعدة
    // البيانات بامتيازات المالك.
    await ownerSql.end({ timeout: 5 });
  }

  const sql = await connect(appUrl);

  let failedFiles = 0;
  try {
    const [who] = await sql`select current_user as role, current_database() as db`;
    log(`\nحزمة pgTAP — الدور: ${who.role} · القاعدة: ${who.db}`);

    // ⚠️ قاتل لا تحذير: Postgres يعفي مالك الجدول من RLS، فحزمة تُشغَّل بدور
    // المالك تمرّ **خضراء بالكامل** وهي لم تُقيَّم عندها سياسة واحدة. تحذير
    // مطبوع مع كود خروج 0 هو أسوأ الاحتمالات: بناء أخضر فوق عزل غير مُختبَر.
    if (who.role !== APP_ROLE) {
      error(
        `✖ الدور الجاري «${who.role}» وليس «${APP_ROLE}». المالك معفى من RLS فتمرّ كل\n` +
          `     تأكيدات العزل فراغياً — نتيجة خضراء هنا بلا أي قيمة. اضبط\n` +
          `     FOUMN_APP_PASSWORD لدور التطبيق وأعد التشغيل.`,
      );
      return 1;
    }

    // ⚠️ الحلقة الأخيرة في السلسلة: المساعدات حُمِّلت بالمالك — لكن هل يراها
    // **دور التطبيق**؟ السؤال بلا تأهيل مخطط عن قصد: ملفات الحزمة تنادِيها
    // هكذا تماماً، فهذا الفحص يسأل بالضبط ما ستسأله هي. وبدونه يعود العَرَض
    // القديم — خمسة أخطاء «does not exist» — ليُخفي سبباً في المخطط أو المنح.
    //
    // `to_regprocedure` لا `::regprocedure`: الأولى تعيد NULL عند الغياب،
    // والثانية **ترمي** خطأً فتختلط «الدالة غائبة» بـ«الاستعلام مكسور».
    // و`case` لا `coalesce`: مع الغياب يجب ألّا تُستدعى has_function_privilege
    // أصلاً — استدعاؤها بـoid لا وجود له خطأ لا قيمة فارغة. و`::oid` صريح
    // يقطع أي التباس بين أحمال has_function_privilege الزائدة.
    const [helpers] = await sql`
      select f.oid is not null as present,
             case when f.oid is null then false
                  else has_function_privilege(current_user, f.oid::oid, 'execute')
             end as executable
        from (select to_regprocedure('test_as_ops()') as oid) f`;
    if (!helpers?.present || !helpers?.executable) {
      error(
        `✖ ${HELPER_FILE} حُمِّل بدور المالك، لكن دور «${APP_ROLE}» ` +
          `${helpers?.present ? "لا يملك حق تنفيذ test_as_ops()" : "لا يرى test_as_ops()"}.\n` +
          `     الحزمة تنادي هذه الدالة بلا تأهيل مخطط، فلا بدّ أن تكون على\n` +
          `     search_path دور التطبيق وممنوحة له. راجع ${HELPER_FILE}: موضع\n` +
          `     التعريف وسطر grant execute.`,
      );
      return 1;
    }

    const [ext] = await sql`select 1 as present from pg_extension where extname = 'pgtap'`;
    if (!ext) {
      error(
        "✖ امتداد pgtap غير مثبّت على هذه القاعدة.\n" +
          "     شغّل بدور المالك: create extension if not exists pgtap;\n" +
          `     (المساعدات في ${HELPER_FILE} يحمّلها المرفاع نفسه باتصال المالك.)`,
      );
      return 1;
    }

    // مفتاح التحقّق من المرفاع ينتقل من البيئة إلى القاعدة كإعداد جلسة:
    // SQL لا يقرأ متغيّرات البيئة. `false` = على مستوى الجلسة، فلا يُلغيه
    // `rollback` الذي يُنهي كل ملف اختبار.
    const selfcheck = env.FOUMN_PGTAP_SELFCHECK === "1" ? "1" : "0";
    await sql`select set_config('foumn.pgtap_selfcheck', ${selfcheck}, false)`;
    if (selfcheck === "1") {
      info("FOUMN_PGTAP_SELFCHECK=1 — يُتوقَّع فشل مقصود في 999_harness_selfcheck.sql");
    }

    ({ failedFiles } = await runSuite({
      files,
      readFile,
      // `.simple()` إلزامي: كل ملف اختبار عدّة عبارات في نصّ واحد، والبروتوكول
      // الممتدّ لا يقبل أكثر من عبارة.
      runSql: (text) => sql.unsafe(text).simple(),
      rollback: () => sql.unsafe("rollback").catch(() => {}),
      log,
      redact,
    }));
  } finally {
    await sql.end({ timeout: 5 });
  }

  log(
    failedFiles === 0
      ? `\nكل الملفات (${files.length}) خضراء.\n`
      : `\n${failedFiles} ملف فاشل من ${files.length}. المرفاع يخرج بكود غير صفري.\n`,
  );
  return failedFiles === 0 ? 0 : 1;
}

// التشغيل فقط حين يُستدعى الملف مباشرةً — الاستيراد في اختبار وحدة لا يتصل بشيء.
const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  try {
    process.exitCode = await run({ env: process.env, argv: process.argv.slice(2) });
  } catch (e) {
    console.error(`\n✖ توقّف: ${makeRedactor([process.env.FOUMN_APP_PASSWORD])(e.message)}\n`);
    process.exitCode = 1;
  }
}
