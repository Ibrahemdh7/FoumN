/**
 * اختبار وحدة لمرفاع pgTAP — بلا أي اتصال بقاعدة بيانات.
 *
 * المرفاع نفسه لا يُختبر بتشغيله على نسخة حيّة (ممنوع هنا)، فالمنطق القابل
 * للكسر بصمت مستخرَج في دوال نقية نختبرها مباشرة:
 *   1. بناء اسم المستخدم بدور التطبيق **مع لاحقة المستأجر** — بدونها يردّ
 *      مجمّع Supabase بـENOIDENTIFIER قبل بلوغ Postgres، فتفشل كل الاختبارات
 *      بخطأ اتصال لا بخطأ صلاحيات (إنذار كاذب مُضلِّل).
 *   2. تفسير مخرجات TAP — لو عدّ الفشل خطأً لخرج المرفاع بصفر رغم الفشل،
 *      وهذا أسوأ من لا مرفاع: ثقة كاذبة.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  buildAppUrl,
  parseTap,
  rowsToTapLines,
  run,
  runSuite,
  selectTestFiles,
  assertNotTransactionPooler,
} from "./pgtap.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const testsDir = resolve(here, "..", "tests", "pgtap");

describe("buildAppUrl", () => {
  it("يستبدل الدور ويحافظ على لاحقة المستأجر", () => {
    const u = new URL(
      buildAppUrl("postgres://postgres.ibrahim:adminpw@db.example.net:5432/postgres", "apppw"),
    );
    expect(u.username).toBe("foumn_app.ibrahim");
  });

  it("يضع كلمة مرور دور التطبيق مكان كلمة مرور المالك", () => {
    const u = new URL(
      buildAppUrl("postgres://postgres.ibrahim:adminpw@db.example.net:5432/postgres", "apppw"),
    );
    expect(u.password).toBe("apppw");
    expect(u.toString()).not.toContain("adminpw");
  });

  it("يحافظ على المضيف والمنفذ واسم القاعدة", () => {
    const u = new URL(
      buildAppUrl("postgres://postgres.ibrahim:adminpw@db.example.net:5432/postgres", "apppw"),
    );
    expect(u.hostname).toBe("db.example.net");
    expect(u.port).toBe("5432");
    expect(u.pathname).toBe("/postgres");
  });

  it("يستخدم الدور مجرّداً حين لا يحمل اسم المالك لاحقة مستأجر", () => {
    const u = new URL(buildAppUrl("postgres://postgres:adminpw@localhost:5432/postgres", "apppw"));
    expect(u.username).toBe("foumn_app");
  });

  it("يحافظ على مستأجر يحوي نقاطاً متعددة", () => {
    const u = new URL(
      buildAppUrl("postgres://postgres.tenant.eu.1:adminpw@h:5432/postgres", "apppw"),
    );
    expect(u.username).toBe("foumn_app.tenant.eu.1");
  });

  it("يحافظ على معاملات الاستعلام مثل sslmode", () => {
    const u = new URL(
      buildAppUrl("postgres://postgres.ibrahim:adminpw@h:5432/postgres?sslmode=require", "apppw"),
    );
    expect(u.searchParams.get("sslmode")).toBe("require");
  });

  it("يرفض رابطاً فارغاً برسالة لا تحوي أي سرّ", () => {
    expect(() => buildAppUrl("", "apppw")).toThrow();
  });

  /**
   * الرابط ليس الوجهة — postgres.js هو الوجهة، وهو يفكّ ترميز كلمة المرور
   * بـ`decodeURIComponent` (`node_modules/postgres/src/index.js`، `parseUrl`).
   * ومُعيِّن `URL.password` في Node **لا يُرمّز** علامة `%`، فكلمة مرور فيها
   * `%73` تصل Postgres حرف `s`. النتيجة `password authentication failed` —
   * أي بالضبط «خطأ اتصال مُضلِّل بدل خطأ صلاحيات» الذي يحذّر منه رأس المرفاع.
   * لذا الاختبار يمرّ عبر postgres.js نفسه لا عبر `new URL` فقط.
   */
  it.each([
    ["a%20b%73c", "نسبة مئوية تشبه ترميزاً صالحاً"],
    ["p%ss", "نسبة مئوية تتبعها أحرف غير ست عشرية"],
    ["100%", "نسبة مئوية في آخر النص"],
    ["a b+c/d?e#f@g:h", "محارف لها معنى داخل الـURL"],
  ])("يوصّل كلمة المرور %j كما هي إلى postgres.js (%s)", async (pass) => {
    const { default: postgres } = await import("postgres");
    const url = buildAppUrl("postgres://postgres.ibrahim:adminpw@db.example.net:5432/postgres", pass);
    const sql = postgres(url, { max: 1 });
    try {
      expect(sql.options.pass).toBe(pass);
      expect(sql.options.user).toBe("foumn_app.ibrahim");
    } finally {
      await sql.end({ timeout: 0 });
    }
  });

  it("يوصّل لاحقة مستأجر فيها محرف يحتاج ترميزاً كما هي إلى postgres.js", async () => {
    const { default: postgres } = await import("postgres");
    const url = buildAppUrl("postgres://postgres.ib%25rahim:adminpw@h:5432/postgres", "apppw");
    const sql = postgres(url, { max: 1 });
    try {
      expect(sql.options.user).toBe("foumn_app.ib%rahim");
    } finally {
      await sql.end({ timeout: 0 });
    }
  });
});

describe("assertNotTransactionPooler", () => {
  it("يرفض منفذ مجمّع المعاملات 6543", () => {
    expect(() =>
      assertNotTransactionPooler("postgres://postgres.x:pw@h:6543/postgres"),
    ).toThrow(/6543/);
  });

  it("يقبل منفذ الجلسة 5432", () => {
    expect(() =>
      assertNotTransactionPooler("postgres://postgres.x:pw@h:5432/postgres"),
    ).not.toThrow();
  });

  it("يقبل منفذ Supabase المحلي 54322", () => {
    expect(() =>
      assertNotTransactionPooler("postgres://postgres.x:pw@h:54322/postgres"),
    ).not.toThrow();
  });

  it("لا يخدعه رقم 6543 داخل كلمة المرور", () => {
    expect(() =>
      assertNotTransactionPooler("postgres://postgres.x:pw6543@h:5432/postgres"),
    ).not.toThrow();
  });
});

describe("selectTestFiles", () => {
  const names = ["021_engine.sql", "000_helpers.sql", "010_rls.sql", "999_harness_selfcheck.sql", "notes.md"];

  it("يرتّب الملفات معجمياً", () => {
    expect(selectTestFiles(names)).toEqual([
      "010_rls.sql",
      "021_engine.sql",
      "999_harness_selfcheck.sql",
    ]);
  });

  it("يستبعد 000_helpers.sql — لا plan() فيه ودور التطبيق لا يستطيع تعريف دوال", () => {
    expect(selectTestFiles(names)).not.toContain("000_helpers.sql");
  });

  it("يستبعد ما ليس ‎.sql", () => {
    expect(selectTestFiles(names)).not.toContain("notes.md");
  });

  /**
   * التحقّق من المرفاع ليس اختياريّاً. `--file 010` كان يُسقط
   * `999_harness_selfcheck.sql` من الحزمة، فيختفي معه كل فحص «هل هذا الدور خاضع
   * لـRLS أصلاً؟» — ويخرج التشغيل أخضر بكود 0 وهو لم يلمس سياسة واحدة. المرفاع
   * يُلحق ملف التحقّق بأي اختيار غير فارغ.
   */
  it("يشغّل ملفاً واحداً عند --file باسمه الكامل، ومعه ملف التحقّق دائماً", () => {
    expect(selectTestFiles(names, "010_rls.sql")).toEqual([
      "010_rls.sql",
      "999_harness_selfcheck.sql",
    ]);
  });

  it("يقبل --file بلا امتداد", () => {
    expect(selectTestFiles(names, "010_rls")).toEqual([
      "010_rls.sql",
      "999_harness_selfcheck.sql",
    ]);
  });

  it("لا يكرّر ملف التحقّق حين يختاره ‎--file نفسه", () => {
    expect(selectTestFiles(names, "999")).toEqual(["999_harness_selfcheck.sql"]);
  });

  it("يعيد قائمة فارغة حين لا يطابق --file شيئاً — ولا يخترع ملف التحقّق", () => {
    expect(selectTestFiles(names, "زائف")).toEqual([]);
  });

  it("لا يُلحق ملف التحقّق حين لا يكون موجوداً في المجلد", () => {
    expect(selectTestFiles(["010_rls.sql", "020_x.sql"], "010")).toEqual(["010_rls.sql"]);
  });
});

describe("rowsToTapLines", () => {
  it("يستخرج سطور TAP من نتيجة عبارة واحدة", () => {
    expect(rowsToTapLines([{ plan: "1..2" }, { is: "ok 1 - أ" }])).toEqual(["1..2", "ok 1 - أ"]);
  });

  it("يسطّح نتائج عبارات متعددة (simple protocol)", () => {
    expect(
      rowsToTapLines([[{ plan: "1..1" }], [{ is: "ok 1 - أ" }], [{ finish: "" }]]),
    ).toEqual(["1..1", "ok 1 - أ", ""]);
  });

  it("يفصل القيمة متعددة الأسطر — تشخيص pgTAP يأتي داخل نفس الصف", () => {
    expect(rowsToTapLines([{ is: "not ok 1 - أ\n# Failed test 1\n#  have: 2" }])).toEqual([
      "not ok 1 - أ",
      "# Failed test 1",
      "#  have: 2",
    ]);
  });

  it("يتجاهل القيم غير النصّية", () => {
    expect(rowsToTapLines([{ count: 3, tap: "ok 1 - أ" }])).toEqual(["ok 1 - أ"]);
  });
});

describe("parseTap", () => {
  it("يعدّ النجاح ويطابق الخطة", () => {
    const r = parseTap(["1..2", "ok 1 - أ", "ok 2 - ب"].join("\n"));
    expect(r.passed).toBe(2);
    expect(r.failed).toBe(0);
    expect(r.plan).toBe(2);
    expect(r.planMismatch).toBeNull();
    expect(r.ok).toBe(true);
  });

  it("يلتقط الفشل باسم الاختبار", () => {
    const r = parseTap(
      [
        "1..2",
        "ok 1 - الأول",
        "not ok 2 - شريك آخر لا يرى مهام هذا الشريك",
        "# Failed test 2",
        "#         have: 2",
        "#         want: 1",
      ].join("\n"),
    );
    expect(r.failed).toBe(1);
    expect(r.ok).toBe(false);
    expect(r.failures).toHaveLength(1);
    expect(r.failures[0].number).toBe(2);
    expect(r.failures[0].name).toBe("شريك آخر لا يرى مهام هذا الشريك");
    expect(r.failures[0].diagnostics).toEqual([
      "# Failed test 2",
      "#         have: 2",
      "#         want: 1",
    ]);
  });

  it("لا يخلط تشخيص فشل بفشل لاحق", () => {
    const r = parseTap(
      ["1..2", "not ok 1 - أ", "# تشخيص أ", "not ok 2 - ب", "# تشخيص ب"].join("\n"),
    );
    expect(r.failures[0].diagnostics).toEqual(["# تشخيص أ"]);
    expect(r.failures[1].diagnostics).toEqual(["# تشخيص ب"]);
  });

  it("يكشف خطة أكبر من عدد الاختبارات", () => {
    const r = parseTap(["1..3", "ok 1 - أ", "ok 2 - ب"].join("\n"));
    expect(r.planMismatch).toEqual({ planned: 3, ran: 2 });
    expect(r.ok).toBe(false);
  });

  it("يكشف خطة أصغر من عدد الاختبارات", () => {
    const r = parseTap(["1..1", "ok 1 - أ", "ok 2 - ب"].join("\n"));
    expect(r.planMismatch).toEqual({ planned: 1, ran: 2 });
    expect(r.ok).toBe(false);
  });

  it("يعتبر غياب الخطة فشلاً — ملف بلا plan() ملف مكسور", () => {
    const r = parseTap(["ok 1 - أ"].join("\n"));
    expect(r.plan).toBeNull();
    expect(r.ok).toBe(false);
  });

  it("يعتبر مخرجات فارغة فشلاً لا نجاحاً صامتاً", () => {
    const r = parseTap("");
    expect(r.ok).toBe(false);
  });

  it("يعدّ SKIP نجاحاً متخطّى لا فشلاً", () => {
    const r = parseTap(["1..2", "ok 1 - أ", "ok 2 # SKIP المفتاح غير مضبوط"].join("\n"));
    expect(r.skipped).toBe(1);
    expect(r.failed).toBe(0);
    expect(r.ok).toBe(true);
  });

  it("لا يخلط وصفاً يحوي عبارة not ok بفشل", () => {
    const r = parseTap(["1..1", "ok 1 - الحالة not ok تُرفض"].join("\n"));
    expect(r.failed).toBe(0);
    expect(r.passed).toBe(1);
  });

  it("يقبل خطة تسبق أو تلي الاختبارات", () => {
    const r = parseTap(["ok 1 - أ", "ok 2 - ب", "1..2"].join("\n"));
    expect(r.plan).toBe(2);
    expect(r.ok).toBe(true);
  });
});

/**
 * جوهر المهمة: مرفاع لا يكسر البناء عديم القيمة. هذه الحالات تغطّي حلقة
 * التشغيل نفسها بحقن منفّذ SQL وهمي — بلا أي اتصال بقاعدة حيّة.
 */
describe("runSuite", () => {
  const green = (n) => [[{ plan: `1..${n}` }], ...Array.from({ length: n }, (_, i) => [{ t: `ok ${i + 1} - أ` }])];

  it("يعيد صفر ملفات فاشلة حين كل الملفات خضراء", async () => {
    const r = await runSuite({
      files: ["010_a.sql", "020_b.sql"],
      readFile: () => "select plan(1); select ok(true);",
      runSql: () => green(1),
    });
    expect(r.failedFiles).toBe(0);
  });

  it("يعدّ ملفاً فيه not ok فاشلاً", async () => {
    const r = await runSuite({
      files: ["010_a.sql"],
      readFile: () => "select plan(1);",
      runSql: () => [[{ plan: "1..1" }], [{ t: "not ok 1 - العزل مكسور" }]],
    });
    expect(r.failedFiles).toBe(1);
  });

  it("يعدّ ملفاً انقطع بخطأ SQL فاشلاً ويتراجع عن المعاملة العالقة", async () => {
    const rollback = vi.fn(async () => {});
    const r = await runSuite({
      files: ["010_a.sql"],
      readFile: () => "select plan(1);",
      runSql: () => {
        throw new Error('relation "organizations" does not exist');
      },
      rollback,
    });
    expect(r.failedFiles).toBe(1);
    expect(rollback).toHaveBeenCalledTimes(1);
  });

  it("يعدّ خطة غير مطابقة فشلاً ولو كان كل سطر ok", async () => {
    const r = await runSuite({
      files: ["010_a.sql"],
      readFile: () => "select plan(3);",
      runSql: () => [[{ plan: "1..3" }], [{ t: "ok 1 - أ" }]],
    });
    expect(r.failedFiles).toBe(1);
  });

  /**
   * قراءة الملف كانت خارج الـtry، فخطأ قراءة واحد يُسقط بقية الحزمة — ومنها
   * ملف التحقّق المُلحَق في آخر القائمة. «يواصل بعد فشل» يجب أن تشمل فشل القراءة.
   */
  it("يعدّ ملفاً تعذّرت قراءته فاشلاً ويواصل بقية الملفات", async () => {
    const ran = [];
    const r = await runSuite({
      files: ["010_a.sql", "999_harness_selfcheck.sql"],
      readFile: (f) => {
        if (f === "010_a.sql") throw new Error("EACCES: permission denied");
        return "select plan(1);";
      },
      runSql: (_t, f) => {
        ran.push(f);
        return [[{ plan: "1..1" }], [{ t: "ok 1 - أ" }]];
      },
      log: () => {},
    });
    expect(r.failedFiles).toBe(1);
    expect(ran).toEqual(["999_harness_selfcheck.sql"]);
  });

  it("يواصل بقية الملفات بعد فشل واحد", async () => {
    const seen = [];
    const r = await runSuite({
      files: ["010_a.sql", "020_b.sql"],
      readFile: (f) => {
        seen.push(f);
        return "select plan(1);";
      },
      runSql: (_t, f) => (f === "010_a.sql" ? [[{ plan: "1..1" }], [{ t: "not ok 1 - أ" }]] : green(1)),
    });
    expect(seen).toEqual(["010_a.sql", "020_b.sql"]);
    expect(r.failedFiles).toBe(1);
  });

  it("لا يطبع كلمة المرور في تقرير فشل يذكرها", async () => {
    const lines = [];
    await runSuite({
      files: ["010_a.sql"],
      readFile: () => "select plan(1);",
      runSql: () => {
        throw new Error("password authentication failed for s3cr3t");
      },
      log: (m) => lines.push(m),
      redact: (m) => String(m).split("s3cr3t").join("«محجوب»"),
    });
    expect(lines.join("\n")).not.toContain("s3cr3t");
  });
});

/**
 * كود الخروج **هو** المنتج: مرفاع يبلّغ عن الفشل ثم يخرج بصفر لا يكسر أي بناء،
 * وهو ما كان بلا تغطية لأن حلقة التشغيل كانت محبوسة في `main()` غير المصدَّرة.
 * `run()` تحقن الاتصال، فتُختبر الحلقة كاملة — من قراءة البيئة إلى القيمة
 * المعادة — بلا أي قاعدة حيّة.
 */
describe("run", () => {
  const env = {
    DIRECT_URL: "postgres://postgres.ibrahim:adminpw@db.example.net:5432/postgres",
    FOUMN_APP_PASSWORD: "apppw",
  };

  /** بديل postgres.js: قالب موسوم يجيب على استعلامات الاستطلاع، و`unsafe` يعيد TAP. */
  function fakeSql({ role = "foumn_app", pgtapInstalled = true, tap = () => [] } = {}) {
    const state = { ended: false, executed: [], settings: [] };
    const tag = async (strings, ...values) => {
      const text = strings.join("?");
      if (text.includes("current_user")) return [{ role, db: "foumn_test" }];
      if (text.includes("pg_extension")) return pgtapInstalled ? [{ present: 1 }] : [];
      if (text.includes("set_config")) {
        state.settings.push(values[0]);
        return [{}];
      }
      return [{}];
    };
    tag.unsafe = (text) => {
      state.executed.push(text);
      const p = Promise.resolve(text === "rollback" ? [] : tap(text));
      p.simple = () => p;
      return p;
    };
    tag.end = async () => {
      state.ended = true;
    };
    tag.state = state;
    return tag;
  }

  const silent = { log: () => {}, error: () => {} };
  const oneFile = {
    listFiles: () => ["010_rls.sql", "999_harness_selfcheck.sql"],
    readFile: () => "select plan(1);",
  };
  const greenTap = () => [[{ plan: "1..1" }], [{ t: "ok 1 - العزل قائم" }]];
  const redTap = () => [[{ plan: "1..1" }], [{ t: "not ok 1 - شريك آخر رأى مهام هذا الشريك" }]];

  it("يعيد 1 حين يُخرج منفّذ SQL سطر not ok", async () => {
    const sql = fakeSql({ tap: redTap });
    const code = await run({ env, argv: [], connect: async () => sql, ...oneFile, ...silent });
    expect(code).toBe(1);
  });

  it("يعيد 0 حين تكون كل الملفات خضراء", async () => {
    const sql = fakeSql({ tap: greenTap });
    const code = await run({ env, argv: [], connect: async () => sql, ...oneFile, ...silent });
    expect(code).toBe(0);
  });

  it("يغلق الاتصال حتى حين يفشل التشغيل", async () => {
    const sql = fakeSql({ tap: redTap });
    await run({ env, argv: [], connect: async () => sql, ...oneFile, ...silent });
    expect(sql.state.ended).toBe(true);
  });

  /**
   * تشغيل بدور المالك يمرّ خضراء فراغياً — المالك معفى من RLS. تحذير لا يغيّر
   * كود الخروج يعني أن `--file 010` بدور المالك يُخرج «كل الملفات خضراء» وكود 0.
   */
  it("يعيد 1 — لا تحذيراً — حين لا يكون الدور الجاري دور التطبيق", async () => {
    const sql = fakeSql({ role: "postgres", tap: greenTap });
    const code = await run({ env, argv: [], connect: async () => sql, ...oneFile, ...silent });
    expect(code).toBe(1);
  });

  it("لا يشغّل أي ملف اختبار حين يكون الدور خاطئاً", async () => {
    const sql = fakeSql({ role: "postgres", tap: greenTap });
    await run({ env, argv: [], connect: async () => sql, ...oneFile, ...silent });
    expect(sql.state.executed).toEqual([]);
  });

  it("يسمّي الدور الخاطئ ودور التطبيق في رسالة الخطأ", async () => {
    const errors = [];
    const sql = fakeSql({ role: "postgres", tap: greenTap });
    await run({
      env,
      argv: [],
      connect: async () => sql,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(errors.join("\n")).toContain("postgres");
    expect(errors.join("\n")).toContain("foumn_app");
  });

  it("يعيد 1 حين لا يكون امتداد pgtap مثبّتاً", async () => {
    const sql = fakeSql({ pgtapInstalled: false, tap: greenTap });
    const code = await run({ env, argv: [], connect: async () => sql, ...oneFile, ...silent });
    expect(code).toBe(1);
  });

  it("يعيد 1 ولا يتصل أصلاً حين تغيب كلمة مرور دور التطبيق", async () => {
    const connect = vi.fn();
    const code = await run({
      env: { DIRECT_URL: env.DIRECT_URL },
      argv: [],
      connect,
      ...oneFile,
      ...silent,
    });
    expect(code).toBe(1);
    expect(connect).not.toHaveBeenCalled();
  });

  it("يعيد 1 ولا يتصل أصلاً حين يغيب رابط الاتصال", async () => {
    const connect = vi.fn();
    const code = await run({
      env: { FOUMN_APP_PASSWORD: "apppw" },
      argv: [],
      connect,
      ...oneFile,
      ...silent,
    });
    expect(code).toBe(1);
    expect(connect).not.toHaveBeenCalled();
  });

  it("يعيد 1 حين لا يطابق --file أي ملف", async () => {
    const sql = fakeSql({ tap: greenTap });
    const code = await run({
      env,
      argv: ["--file", "زائف"],
      connect: async () => sql,
      ...oneFile,
      ...silent,
    });
    expect(code).toBe(1);
  });

  it("يصل الرابط المبني بدور التطبيق إلى طبقة الاتصال", async () => {
    let seen;
    const sql = fakeSql({ tap: greenTap });
    await run({
      env,
      argv: [],
      connect: async (url) => {
        seen = url;
        return sql;
      },
      ...oneFile,
      ...silent,
    });
    expect(new URL(seen).username).toBe("foumn_app.ibrahim");
    expect(seen).not.toContain("adminpw");
  });

  it("ينقل مفتاح التحقّق من البيئة إلى إعداد الجلسة", async () => {
    const sql = fakeSql({ tap: greenTap });
    await run({
      env: { ...env, FOUMN_PGTAP_SELFCHECK: "1" },
      argv: [],
      connect: async () => sql,
      ...oneFile,
      ...silent,
    });
    expect(sql.state.settings).toEqual(["1"]);
  });

  /**
   * إلحاق ملف التحقّق بلا جدوى إن كان الملف نفسه غائباً: إعادة تسميته أو حذفه
   * كانت تُسقطه بصمت فتخرج الحزمة خضراء بكود 0 بلا أي سؤال للقاعدة عن الدور —
   * نفس الثقة الكاذبة من باب آخر. الغياب حالة فشل، لا حالة «تخطَّ بهدوء».
   */
  it("يعيد 1 حين يغيب ملف التحقّق عن الحزمة", async () => {
    const sql = fakeSql({ tap: greenTap });
    const code = await run({
      env,
      argv: [],
      connect: async () => sql,
      listFiles: () => ["010_rls.sql"],
      readFile: () => "select plan(1);",
      ...silent,
    });
    expect(code).toBe(1);
  });

  it("يسمّي ملف التحقّق الغائب في رسالة الخطأ", async () => {
    const errors = [];
    const sql = fakeSql({ tap: greenTap });
    await run({
      env,
      argv: [],
      connect: async () => sql,
      listFiles: () => ["010_rls.sql"],
      readFile: () => "select plan(1);",
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(errors.join("\n")).toContain("999_harness_selfcheck.sql");
  });

  it("يشرح رابطاً غير صالح برسالة مفهومة لا بـTypeError خام", async () => {
    await expect(
      run({
        env: { DIRECT_URL: "ليس رابطاً", FOUMN_APP_PASSWORD: "apppw" },
        argv: [],
        connect: async () => fakeSql({ tap: greenTap }),
        ...oneFile,
        ...silent,
      }),
    ).rejects.toThrow(/DIRECT_URL/);
  });

  /**
   * كلمة مرور **المالك** تأتي داخل DIRECT_URL، وكانت خارج قائمة أسرار الرقيب
   * — فرسالة خطأ من المكتبة تذكرها كانت تُطبع كما هي. الرأس يَعِد بأن «كل رسالة
   * تمرّ عبر redact()»، فالوعد يشمل السرّين لا واحداً.
   */
  it("لا يطبع كلمة مرور المالك القادمة في DIRECT_URL", async () => {
    const lines = [];
    const sql = fakeSql({
      tap: () => {
        throw new Error("connection failed using password 0wnerS3cret");
      },
    });
    await run({
      env: {
        DIRECT_URL: "postgres://postgres.ibrahim:0wnerS3cret@db.example.net:5432/postgres",
        FOUMN_APP_PASSWORD: "apppw",
      },
      argv: [],
      connect: async () => sql,
      ...oneFile,
      log: (m) => lines.push(String(m)),
      error: (m) => lines.push(String(m)),
    });
    expect(lines.join("\n")).not.toContain("0wnerS3cret");
  });

  it("لا يطبع كلمة مرور دور التطبيق في أي سطر", async () => {
    const lines = [];
    const sql = fakeSql({
      tap: () => {
        throw new Error("password authentication failed for user (s3cr3tpw)");
      },
    });
    await run({
      env: { ...env, FOUMN_APP_PASSWORD: "s3cr3tpw" },
      argv: [],
      connect: async () => sql,
      ...oneFile,
      log: (m) => lines.push(String(m)),
      error: (m) => lines.push(String(m)),
    });
    expect(lines.join("\n")).not.toContain("s3cr3tpw");
  });
});

/**
 * ملف التحقّق من المرفاع لا يمكن تشغيله هنا (لا قاعدة حيّة)، لكن الخطأ الذي
 * وقع فيه خطأ **بنيوي** يُمسك بقراءة نصّه: تأكيد ملكية مبنيّ على تجميع
 * (`bool_or`) يمرّ فراغياً حين لا يوجد صفّ أصلاً — `bool_or` على صفر صفوف يعيد
 * NULL، و`coalesce(...,false)` يجعله false، و`not false` = true ⇒ أخضر كاذب.
 * فلا بدّ أن يسبقه تأكيد وجود صريح.
 */
describe("999_harness_selfcheck.sql", () => {
  const text = readFileSync(join(testsDir, "999_harness_selfcheck.sql"), "utf8");
  const code = text
    .split(/\r?\n/)
    .filter((l) => !/^\s*--/.test(l))
    .join("\n");

  it("يؤكّد وجود جدول organizations قبل أن يؤكّد عدم ملكيته", () => {
    const existsAt = code.search(/has_table\s*\(/);
    const ownerAt = code.search(/pg_has_role\s*\(/);
    expect(existsAt).toBeGreaterThan(-1);
    expect(ownerAt).toBeGreaterThan(-1);
    expect(existsAt).toBeLessThan(ownerAt);
  });

  it("يسمّي organizations في تأكيد الوجود نفسه", () => {
    const call = /has_table\s*\([^;]*?\)/s.exec(code);
    expect(call?.[0]).toContain("organizations");
  });

  /**
   * الخطة والعدد الفعلي يفترقان بصمت حين يضيف أحدهم تأكيداً وينسى `plan()`.
   * المرفاع يعدّ ذلك فشلاً على القاعدة الحيّة؛ هذا يمسكه قبل الوصول إليها.
   *
   * العدّ على **استدعاءات تأكيد pgTAP** لا على العبارات: عبارة إعداد مثل
   * `set local role ...;` ليست تأكيداً، ولو عُدّت لدفعت من يضيفها إلى رفع رقم
   * `plan()` خطأً — فيتحوّل حارسٌ ضدّ الانحراف إلى مصدر له.
   */
  it("رقم plan() يطابق عدد تأكيدات pgTAP المكتوبة فعلاً", () => {
    // بلا راية `g`: ‏`RegExp.test` مع `g` يحتفظ بـ`lastIndex` فيتناوب بين
    // صحيح وخطأ على نفس التعبير — عدّ خاطئ بصمت.
    const ASSERTION =
      /\b(ok|is|isnt|has_table|has_column|col_is_pk|throws_ok|lives_ok|results_eq|set_eq|policies_are)\s*\(/;
    const planned = Number(/plan\s*\(\s*(\d+)\s*\)/.exec(code)?.[1]);
    const body = code.slice(code.indexOf("plan("), code.indexOf("finish("));
    const statements = body
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s && !/^select\s+plan\s*\(/.test(s));
    // كل عبارة تأكيد واحدة مهما تعدّدت الاستدعاءات داخلها (`case ... ok ... skip`).
    const assertions = statements.filter((s) => ASSERTION.test(s) || /\bskip\s*\(/.test(s));
    expect(planned).toBeGreaterThan(0);
    expect(assertions).toHaveLength(planned);
  });

  it("لا تُحتسب عبارات الإعداد ضمن الخطة — الحارس لا يدفع إلى رفع plan() خطأً", () => {
    const withSetup = code.replace("select has_table(", "set local statement_timeout = 0;\nselect has_table(");
    const body = withSetup.slice(withSetup.indexOf("plan("), withSetup.indexOf("finish("));
    const setupCount = body
      .split(";")
      .map((s) => s.trim())
      .filter((s) => /^set\s+local\b/.test(s)).length;
    expect(setupCount).toBe(1);
    const ASSERTION =
      /\b(ok|is|isnt|has_table|has_column|col_is_pk|throws_ok|lives_ok|results_eq|set_eq|policies_are)\s*\(/;
    const counted = body
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s && !/^select\s+plan\s*\(/.test(s))
      .filter((s) => ASSERTION.test(s) || /\bskip\s*\(/.test(s));
    expect(counted).toHaveLength(Number(/plan\s*\(\s*(\d+)\s*\)/.exec(code)?.[1]));
  });

  it("يبقى محاطاً بـbegin/rollback فلا يترك أثراً على القاعدة", () => {
    expect(/^\s*begin\s*;/m.test(code)).toBe(true);
    expect(/rollback\s*;\s*$/.test(code.trim())).toBe(true);
  });
});
