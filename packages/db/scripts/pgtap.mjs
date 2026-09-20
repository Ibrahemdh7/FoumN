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
 * المتطلّب السابق على النسخة: `create extension if not exists pgtap;` ثم تحميل
 * `tests/pgtap/000_helpers.sql` **بدور المالك** (دور التطبيق لا يملك CREATE على
 * مخطط public). المرفاع يتحقّق من الأول ويوقف التشغيل برسالة واضحة إن غاب.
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
 * ملفات `000_*` ليست اختبارات: لا `plan()` فيها، وهي تُعرّف دوالّ مساعدة يحمّلها
 * المالك مرة واحدة (دور التطبيق لا يستطيع `create function` على public). لو
 * شغّلناها ضمن الحزمة لفشلت بخطأ صلاحيات لا علاقة له بأي سياسة.
 */
const HELPER_PREFIX = "000_";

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

  const files = selectTestFiles(listFiles(), only);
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

    const [ext] = await sql`select 1 as present from pg_extension where extname = 'pgtap'`;
    if (!ext) {
      error(
        "✖ امتداد pgtap غير مثبّت على هذه القاعدة.\n" +
          "     شغّل بدور المالك: create extension if not exists pgtap;\n" +
          "     ثم حمّل tests/pgtap/000_helpers.sql بدور المالك أيضاً.",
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
