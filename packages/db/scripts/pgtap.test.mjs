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
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  buildAppUrl,
  loadHelpers,
  parseTap,
  rowsToTapLines,
  run,
  runSuite,
  selectHelperFiles,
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

/**
 * القائمة المقابلة: ما يُحمَّل **بدور المالك** قبل الحزمة. فصلها عن
 * `selectTestFiles` ليس تجميلاً — القائمتان تُشغَّلان باتصالين مختلفين
 * وصلاحيتين مختلفتين، وتقاطعهما يعني إمّا ملف اختبار يمرّ فراغياً بالمالك،
 * وإمّا ملف مساعدات يفشل بـ`permission denied` بدور التطبيق.
 */
describe("selectHelperFiles", () => {
  const names = [
    "021_engine.sql",
    "000_helpers.sql",
    "010_rls.sql",
    "999_harness_selfcheck.sql",
    "notes.md",
  ];

  it("يختار ملف المساعدات وحده", () => {
    expect(selectHelperFiles(names)).toEqual(["000_helpers.sql"]);
  });

  it("لا يختار أي ملف اختبار", () => {
    expect(selectHelperFiles(names)).not.toContain("010_rls.sql");
    expect(selectHelperFiles(names)).not.toContain("999_harness_selfcheck.sql");
  });

  it("يستبعد ما ليس ‎.sql ولو بدأ بالبادئة نفسها", () => {
    expect(selectHelperFiles(["000_helpers.md", "000_notes.txt"])).toEqual([]);
  });

  it("يرتّب مساعدات متعددة معجمياً — ترتيب التحميل يهمّ حين يستدعي أحدها الآخر", () => {
    expect(selectHelperFiles(["000_b.sql", "000_a.sql"])).toEqual(["000_a.sql", "000_b.sql"]);
  });

  it("يعيد قائمة فارغة حين لا مساعدات — والمرفاع يتوقّف عندها لا يُكمل", () => {
    expect(selectHelperFiles(["010_rls.sql"])).toEqual([]);
  });

  /** القائمتان لا تتقاطعان: لا ملف يُشغَّل مرتين ولا بالاتصال الخطأ. */
  it("لا تتقاطع قائمة المساعدات مع قائمة الاختبارات", () => {
    const helpers = selectHelperFiles(names);
    const tests = selectTestFiles(names);
    expect(helpers.filter((n) => tests.includes(n))).toEqual([]);
    expect(helpers.length).toBeGreaterThan(0);
    expect(tests.length).toBeGreaterThan(0);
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
 * تحميل المساعدات نقيض `runSuite` في كل شيء: يُنفَّذ **بدور المالك** لا بدور
 * التطبيق، ولا يُفسَّر كـTAP (لا `plan()` فيه)، و**لا يواصل بعد فشل**.
 *
 * عدم المواصلة هو المطلب بعينه: حزمة تُشغَّل بلا مساعدات تُخرج خمسة أخطاء
 * `function test_as_ops() does not exist` — كلها أعراض لسبب واحد لا يظهر في
 * أيٍّ منها. فالفشل هنا يجب أن يصعد فوراً ليُبلَّغ عنه بسببه الحقيقي.
 */
describe("loadHelpers", () => {
  it("ينفّذ نصّ كل ملف مساعدات بالترتيب", async () => {
    const executed = [];
    await loadHelpers({
      files: ["000_a.sql", "000_b.sql"],
      readFile: (f) => `-- ${f}`,
      runSql: (text) => executed.push(text),
    });
    expect(executed).toEqual(["-- 000_a.sql", "-- 000_b.sql"]);
  });

  /**
   * `permission denied for schema public` وحدها لا تقول **أي ملف** سبّبتها.
   * إلحاق الاسم بالرسالة هو الفرق بين تقرير يُصلَح وتقرير يُخمَّن.
   */
  it("يُلحق اسم الملف بالخطأ — الرسالة الخام لا تسمّي مصدرها", async () => {
    await expect(
      loadHelpers({
        files: ["000_helpers.sql"],
        readFile: () => "create function ...",
        runSql: () => {
          throw new Error("permission denied for schema public");
        },
      }),
    ).rejects.toThrow(/000_helpers\.sql.*permission denied for schema public/s);
  });

  it("يصعد بخطأ القراءة كذلك لا بخطأ التنفيذ وحده", async () => {
    await expect(
      loadHelpers({
        files: ["000_helpers.sql"],
        readFile: () => {
          throw new Error("ENOENT: no such file");
        },
        runSql: () => {},
      }),
    ).rejects.toThrow(/000_helpers\.sql.*ENOENT/s);
  });

  it("لا يُنفّذ الملف التالي بعد فشل الأول", async () => {
    const executed = [];
    await loadHelpers({
      files: ["000_a.sql", "000_b.sql"],
      readFile: (f) => f,
      runSql: (text) => {
        executed.push(text);
        throw new Error("boom");
      },
    }).catch(() => {});
    expect(executed).toEqual(["000_a.sql"]);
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

  /**
   * نصّان متمايزان لا نصّ واحد: بهما يُثبَت **أين** نُفِّذ كلّ شيء — نصّ المساعدات
   * يجب ألّا يُرى إلا على اتصال المالك، ونصّ الاختبار إلا على اتصال دور التطبيق.
   */
  const HELPERS_SQL =
    "create or replace function test_as_ops() returns void language sql as $$ select 1 $$;";
  const TEST_SQL = "select plan(1);";

  /**
   * بديل postgres.js: قالب موسوم يجيب على استعلامات الاستطلاع، و`unsafe` يعيد TAP.
   *
   * `trace` مشترك بين الاتصالين، فيلتقط **الترتيب** بينهما — وهو نصف ما يُثبَت
   * هنا: المساعدات بالمالك أولاً، ثم يُغلق اتصاله، ثم تُشغَّل الحزمة بدور التطبيق.
   *
   * ⚠️ وهو السجلّ **الوحيد** الذي يقيس الترتيب: `state.queries` يملؤه القالب
   * الموسوم وحده، و`state.executed` يملؤه `unsafe()` وحده — سجلّان لا يلتقيان،
   * فأي تأكيد ترتيب يقارن بينهما لا يقول شيئاً. لذلك يُسجَّل في `trace` كلٌّ من
   * تثبيت `search_path` (`:pin`) والتنفيذ (`:sql`) والإغلاق (`:end`).
   */
  function fakeSql({
    role = "foumn_app",
    pgtapInstalled = true,
    helpersVisible = { present: true, executable: true },
    queryError = null,
    tap = () => [],
    label = "app",
    trace = [],
  } = {}) {
    const state = { ended: false, executed: [], settings: [], queries: [], trace };
    const tag = async (strings, ...values) => {
      const text = strings.join("?");
      state.queries.push(text);
      // اتصال ميت: كل استعلام عليه يرمي. سُجِّل نصّ الاستعلام ولم يُسجَّل أثره —
      // فاستعلام فاشل لم يثبّت شيئاً.
      if (queryError) throw new Error(queryError);
      // علامة التثبيت في `trace` لا في `state.queries` وحده: بدونها يصير تأكيد
      // «التثبيت قبل التحميل» فراغياً — يمرّ أخضر ولو نُقل التثبيت بعد
      // `loadHelpers()` حيث لا أثر له إطلاقاً.
      if (text.includes("search_path")) trace.push(`${label}:pin`);
      // ⚠️ قبل فحص `current_user`: استعلام رؤية المساعدات يحوي `current_user`
      // داخل `has_function_privilege`، فترتيب الفحوص هنا ليس اعتباطياً.
      if (text.includes("to_regprocedure")) return [helpersVisible];
      if (text.includes("current_user")) return [{ role, db: "foumn_test" }];
      if (text.includes("pg_extension")) return pgtapInstalled ? [{ present: 1 }] : [];
      if (text.includes("set_config")) {
        state.settings.push(values[0] ?? text);
        return [{}];
      }
      return [{}];
    };
    tag.unsafe = (text) => {
      state.executed.push(text);
      trace.push(`${label}:${text === "rollback" ? "rollback" : "sql"}`);
      const p = Promise.resolve(text === "rollback" ? [] : tap(text));
      p.simple = () => p;
      return p;
    };
    tag.end = async () => {
      state.ended = true;
      trace.push(`${label}:end`);
    };
    tag.state = state;
    return tag;
  }

  /**
   * اتصالان لا واحد، و`connect` يوجّه **بالرابط لا بالترتيب**: ما كان اسم
   * مستخدمه `foumn_app.*` يذهب لاتصال الحزمة، وما عداه لاتصال المالك.
   *
   * التوجيه بالرابط تأكيد ضمني بذاته: لو حمّل المرفاع المساعدات على الرابط
   * المُبدَّل الدور — أي بدور التطبيق — لوصلت إلى اتصال الحزمة وانكشف الأمر
   * هنا، بدل أن يمرّ بصمت ثم يفشل على النسخة الحيّة بـpermission denied.
   */
  function harness({
    ownerConnectError = null,
    ownerSqlError = null,
    ownerQueryError = null,
    ownerRole = "postgres",
    ...appOptions
  } = {}) {
    const trace = [];
    const app = fakeSql({ ...appOptions, label: "app", trace });
    const owner = fakeSql({
      role: ownerRole,
      label: "owner",
      trace,
      queryError: ownerQueryError,
      tap: () => {
        if (ownerSqlError) throw new Error(ownerSqlError);
        return [];
      },
    });
    const calls = [];
    const connect = async (url) => {
      calls.push(url);
      let user = "";
      try {
        user = decodeURIComponent(new URL(url).username);
      } catch {
        /* رابط غير صالح: عامله معاملة رابط المالك. */
      }
      if (user.startsWith("foumn_app")) return app;
      if (ownerConnectError) throw new Error(ownerConnectError);
      return owner;
    };
    return { connect, app, owner, calls, trace };
  }

  const silent = { log: () => {}, error: () => {} };
  const oneFile = {
    listFiles: () => ["000_helpers.sql", "010_rls.sql", "999_harness_selfcheck.sql"],
    readFile: (f) => (f === "000_helpers.sql" ? HELPERS_SQL : TEST_SQL),
  };
  const greenTap = () => [[{ plan: "1..1" }], [{ t: "ok 1 - العزل قائم" }]];
  const redTap = () => [[{ plan: "1..1" }], [{ t: "not ok 1 - شريك آخر رأى مهام هذا الشريك" }]];

  it("يعيد 1 حين يُخرج منفّذ SQL سطر not ok", async () => {
    const h = harness({ tap: redTap });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(code).toBe(1);
  });

  it("يعيد 0 حين تكون كل الملفات خضراء", async () => {
    const h = harness({ tap: greenTap });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(code).toBe(0);
  });

  it("يغلق اتصال الحزمة حتى حين يفشل التشغيل", async () => {
    const h = harness({ tap: redTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.app.state.ended).toBe(true);
  });

  /**
   * تشغيل بدور المالك يمرّ خضراء فراغياً — المالك معفى من RLS. تحذير لا يغيّر
   * كود الخروج يعني أن `--file 010` بدور المالك يُخرج «كل الملفات خضراء» وكود 0.
   */
  it("يعيد 1 — لا تحذيراً — حين لا يكون دور اتصال الحزمة دور التطبيق", async () => {
    const h = harness({ role: "postgres", tap: greenTap });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(code).toBe(1);
  });

  it("لا يشغّل أي ملف اختبار حين يكون الدور خاطئاً", async () => {
    const h = harness({ role: "postgres", tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.app.state.executed).toEqual([]);
  });

  it("يسمّي الدور الخاطئ ودور التطبيق في رسالة الخطأ", async () => {
    const errors = [];
    const h = harness({ role: "postgres", tap: greenTap });
    await run({
      env,
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(errors.join("\n")).toContain("postgres");
    expect(errors.join("\n")).toContain("foumn_app");
  });

  it("يعيد 1 حين لا يكون امتداد pgtap مثبّتاً", async () => {
    const h = harness({ pgtapInstalled: false, tap: greenTap });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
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
    const h = harness({ tap: greenTap });
    const code = await run({
      env,
      argv: ["--file", "زائف"],
      connect: h.connect,
      ...oneFile,
      ...silent,
    });
    expect(code).toBe(1);
  });

  it("يصل الرابط المبني بدور التطبيق إلى طبقة الاتصال", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    const appCall = h.calls.find((u) =>
      decodeURIComponent(new URL(u).username).startsWith("foumn_app"),
    );
    expect(new URL(appCall).username).toBe("foumn_app.ibrahim");
    expect(appCall).not.toContain("adminpw");
  });

  it("ينقل مفتاح التحقّق من البيئة إلى إعداد الجلسة", async () => {
    const h = harness({ tap: greenTap });
    await run({
      env: { ...env, FOUMN_PGTAP_SELFCHECK: "1" },
      argv: [],
      connect: h.connect,
      ...oneFile,
      ...silent,
    });
    expect(h.app.state.settings).toEqual(["1"]);
  });

  /**
   * إلحاق ملف التحقّق بلا جدوى إن كان الملف نفسه غائباً: إعادة تسميته أو حذفه
   * كانت تُسقطه بصمت فتخرج الحزمة خضراء بكود 0 بلا أي سؤال للقاعدة عن الدور —
   * نفس الثقة الكاذبة من باب آخر. الغياب حالة فشل، لا حالة «تخطَّ بهدوء».
   */
  it("يعيد 1 حين يغيب ملف التحقّق عن الحزمة", async () => {
    const h = harness({ tap: greenTap });
    const code = await run({
      env,
      argv: [],
      connect: h.connect,
      listFiles: () => ["000_helpers.sql", "010_rls.sql"],
      readFile: oneFile.readFile,
      ...silent,
    });
    expect(code).toBe(1);
  });

  it("يسمّي ملف التحقّق الغائب في رسالة الخطأ", async () => {
    const errors = [];
    const h = harness({ tap: greenTap });
    await run({
      env,
      argv: [],
      connect: h.connect,
      listFiles: () => ["000_helpers.sql", "010_rls.sql"],
      readFile: oneFile.readFile,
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
        connect: harness({ tap: greenTap }).connect,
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
    const h = harness({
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
      connect: h.connect,
      ...oneFile,
      log: (m) => lines.push(String(m)),
      error: (m) => lines.push(String(m)),
    });
    expect(lines.join("\n")).not.toContain("0wnerS3cret");
  });

  it("لا يطبع كلمة مرور دور التطبيق في أي سطر", async () => {
    const lines = [];
    const h = harness({
      tap: () => {
        throw new Error("password authentication failed for user (s3cr3tpw)");
      },
    });
    await run({
      env: { ...env, FOUMN_APP_PASSWORD: "s3cr3tpw" },
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: (m) => lines.push(String(m)),
      error: (m) => lines.push(String(m)),
    });
    expect(lines.join("\n")).not.toContain("s3cr3tpw");
  });

  /* ─────────────── تحميل المساعدات باتصال المالك (استثناء مقصود) ─────────────── */

  /**
   * المشكلة المُقاسة التي وُجدت هذه الحالات لأجلها: `000_helpers.sql` يُعرّف
   * `test_as_ops()`/`test_as()` بـ`create or replace function` على مخطط
   * `public`، ودور التطبيق **ممنوع من CREATE هناك** (مُقاس على النسخة:
   * `permission denied for schema public`). والمرفاع كان يشغّل كل شيء بدور
   * التطبيق، فالمساعدات لا تُحمَّل أبداً وتفشل خمسة ملفات بـ
   * `function test_as_ops() does not exist` — خطأ يُضلِّل تماماً عن سببه.
   */
  it("يفتح اتصال المالك برابط DIRECT_URL كما هو — بلا تبديل الدور", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.calls[0]).toBe(env.DIRECT_URL);
    expect(new URL(h.calls[0]).username).toBe("postgres.ibrahim");
  });

  it("يحمّل 000_helpers.sql باتصال المالك", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.owner.state.executed).toEqual([HELPERS_SQL]);
  });

  /** المالك معفى من RLS: لو مرّ ملف اختبار واحد من هنا لمرّ فراغياً. */
  it("لا يشغّل أي ملف اختبار باتصال المالك", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.owner.state.executed).not.toContain(TEST_SQL);
    expect(h.app.state.executed).toContain(TEST_SQL);
  });

  it("لا يحمّل المساعدات على اتصال دور التطبيق", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.app.state.executed).not.toContain(HELPERS_SQL);
  });

  it("يحمّل المساعدات ويغلق اتصال المالك **قبل** أول ملف اختبار", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    const loadedAt = h.trace.indexOf("owner:sql");
    const closedAt = h.trace.indexOf("owner:end");
    const firstTestAt = h.trace.indexOf("app:sql");
    expect(loadedAt).toBeGreaterThanOrEqual(0);
    expect(closedAt).toBeGreaterThan(loadedAt);
    expect(firstTestAt).toBeGreaterThan(closedAt);
  });

  it("يحمّل المساعدات كذلك حين يُطلب ملف واحد بـ--file", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: ["--file", "010_rls"], connect: h.connect, ...oneFile, ...silent });
    expect(h.owner.state.executed).toEqual([HELPERS_SQL]);
  });

  /**
   * ⚠️ جوهر المطلب: التوقّف برسالة تسمّي السبب. المواصلة بلا مساعدات تُنتج خمسة
   * أخطاء `does not exist` تُضلِّل قارئها عن سببها الحقيقي — وهو ما وقع فعلاً.
   */
  it("يعيد 1 ولا يشغّل أي اختبار حين يتعذّر فتح اتصال المالك", async () => {
    const h = harness({ tap: greenTap, ownerConnectError: "getaddrinfo ENOTFOUND db.example.net" });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(code).toBe(1);
    expect(h.app.state.executed).toEqual([]);
    expect(h.calls).toEqual([env.DIRECT_URL]);
  });

  it("يسمّي سبب تعذّر اتصال المالك والملف الذي تعطّل تحميله", async () => {
    const errors = [];
    const h = harness({ tap: greenTap, ownerConnectError: "getaddrinfo ENOTFOUND db.example.net" });
    await run({
      env,
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    const text = errors.join("\n");
    expect(text).toContain("ENOTFOUND");
    expect(text).toContain("000_helpers.sql");
  });

  /**
   * الحالة السابقة تحقن فشلاً في `connect` نفسه — وهو فرع شبه غير مبلوغ على
   * الحقيقة: `postgres(url)` **كسول**، يبني كائناً ولا يفتح مقبساً، فلا يرمي
   * ENOTFOUND إطلاقاً. المسار الواقعي لفشل الشبكة هو هذا: أول استعلام على
   * الاتصال (`select current_user`) هو من يرمي. الحكم يجب أن يكون هو هو —
   * كود 1، لا ملف اختبار واحد مُشغَّل، ورسالة تسمّي السبب — وإلا كان الفرع
   * المُغطّى غير المسلوك يوهم بتغطية ما يُسلَك فعلاً.
   */
  it("يعيد 1 ولا يشغّل أي اختبار حين يظهر فشل اتصال المالك عند أول استعلام", async () => {
    const errors = [];
    const h = harness({ tap: greenTap, ownerQueryError: "getaddrinfo ENOTFOUND db.example.net" });
    const code = await run({
      env,
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(code).toBe(1);
    expect(h.owner.state.executed).toEqual([]);
    expect(h.app.state.executed).toEqual([]);
    // لم يُفتح اتصال الحزمة أصلاً: التوقّف قبله لا بعده.
    expect(h.calls).toEqual([env.DIRECT_URL]);
    expect(errors.join("\n")).toContain("ENOTFOUND");
  });

  /** الاتصال يُغلق ولو مات عند أول استعلام — لا مقبس معلّق بامتيازات المالك. */
  it("يغلق اتصال المالك حين يموت عند أول استعلام", async () => {
    const h = harness({ tap: greenTap, ownerQueryError: "getaddrinfo ENOTFOUND db.example.net" });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.owner.state.ended).toBe(true);
  });

  it("يعيد 1 ولا يشغّل أي اختبار حين يفشل تحميل المساعدات نفسه", async () => {
    const h = harness({ tap: greenTap, ownerSqlError: "permission denied for schema public" });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(code).toBe(1);
    expect(h.app.state.executed).toEqual([]);
  });

  it("يسمّي الملف وسبب فشل التحميل — لا خمسة أخطاء does not exist", async () => {
    const errors = [];
    const h = harness({ tap: greenTap, ownerSqlError: "permission denied for schema public" });
    await run({
      env,
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    const text = errors.join("\n");
    expect(text).toContain("000_helpers.sql");
    expect(text).toContain("permission denied for schema public");
  });

  it("يغلق اتصال المالك حتى حين يفشل تحميل المساعدات", async () => {
    const h = harness({ tap: greenTap, ownerSqlError: "permission denied for schema public" });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(h.owner.state.ended).toBe(true);
  });

  it("لا يطبع كلمة مرور المالك في رسالة فشل تحميل المساعدات", async () => {
    const lines = [];
    const h = harness({
      tap: greenTap,
      ownerSqlError: "password authentication failed: 0wnerS3cret",
    });
    await run({
      env: {
        DIRECT_URL: "postgres://postgres.ibrahim:0wnerS3cret@db.example.net:5432/postgres",
        FOUMN_APP_PASSWORD: "apppw",
      },
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: (m) => lines.push(String(m)),
      error: (m) => lines.push(String(m)),
    });
    expect(lines.join("\n")).not.toContain("0wnerS3cret");
  });

  /**
   * DIRECT_URL يشير إلى دور التطبيق = لا CREATE على public = نفس الفشل من باب
   * آخر. رسالة تسمّي المتغيّر والدور أنفع من `permission denied` خام.
   */
  it("يعيد 1 حين يشير DIRECT_URL إلى دور التطبيق نفسه", async () => {
    const errors = [];
    const h = harness({ tap: greenTap, ownerRole: "foumn_app" });
    const code = await run({
      env,
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(code).toBe(1);
    expect(h.owner.state.executed).toEqual([]);
    expect(errors.join("\n")).toContain("DIRECT_URL");
  });

  /** غياب ملف المساعدات = نفس الخمسة أخطاء المُضلِّلة. يُمسَك قبل أي اتصال. */
  it("يعيد 1 ولا يتصل أصلاً حين يغيب 000_helpers.sql عن المجلد", async () => {
    const h = harness({ tap: greenTap });
    const code = await run({
      env,
      argv: [],
      connect: h.connect,
      listFiles: () => ["010_rls.sql", "999_harness_selfcheck.sql"],
      readFile: oneFile.readFile,
      ...silent,
    });
    expect(code).toBe(1);
    expect(h.calls).toEqual([]);
  });

  it("يسمّي ملف المساعدات الغائب في رسالة الخطأ", async () => {
    const errors = [];
    const h = harness({ tap: greenTap });
    await run({
      env,
      argv: [],
      connect: h.connect,
      listFiles: () => ["010_rls.sql", "999_harness_selfcheck.sql"],
      readFile: oneFile.readFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(errors.join("\n")).toContain("000_helpers.sql");
  });

  /**
   * تثبيت المخطط قبل التحميل: `search_path` الافتراضي يبدأ بـ`"$user"`، فلو
   * وُجد مخطط باسم مستخدم المالك لهبطت الدوال فيه ولم يرها دور التطبيق —
   * «does not exist» نفسها رغم تحميل ناجح ظاهرياً.
   */
  it("يثبّت search_path على public قبل تحميل المساعدات", async () => {
    const h = harness({ tap: greenTap });
    await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    const pinnedAt = h.owner.state.queries.findIndex((q) => q.includes("search_path"));
    expect(pinnedAt).toBeGreaterThanOrEqual(0);
    expect(h.owner.state.queries[pinnedAt]).toContain("public");

    // ⚠️ التثبيت **قبل** التنفيذ لا بعده — وهذا نصف المطلب لا حاشية عليه:
    // تثبيت يلي `loadHelpers()` عديم الأثر تماماً (الدوال هبطت في مخطط
    // `"$user"` قبله). والترتيب يُقاس على `trace` وحده: موضع التثبيت يأتي من
    // القالب الموسوم وموضع التحميل من `unsafe()`، فمقارنتهما عبر `state.queries`
    // — الذي لا يرى `unsafe()` — تأكيد فراغي يمرّ أخضر على الحالتين.
    const pinAt = h.trace.indexOf("owner:pin");
    const loadedAt = h.trace.indexOf("owner:sql");
    expect(pinAt).toBeGreaterThanOrEqual(0);
    expect(loadedAt).toBeGreaterThanOrEqual(0);
    expect(pinAt).toBeLessThan(loadedAt);
  });

  /**
   * الحلقة الأخيرة: حُمِّلت بالمالك — لكن هل **يراها** دور التطبيق؟ الفحص
   * يسأل بلا تأهيل مخطط، تماماً كما تنادِيها ملفات الحزمة.
   */
  it("يعيد 1 حين لا يرى دور التطبيق المساعدات رغم تحميلها بالمالك", async () => {
    const h = harness({ tap: greenTap, helpersVisible: { present: false, executable: false } });
    const code = await run({ env, argv: [], connect: h.connect, ...oneFile, ...silent });
    expect(code).toBe(1);
    expect(h.app.state.executed).toEqual([]);
  });

  it("يعيد 1 حين يراها دور التطبيق ولا يملك حق تنفيذها", async () => {
    const errors = [];
    const h = harness({ tap: greenTap, helpersVisible: { present: true, executable: false } });
    const code = await run({
      env,
      argv: [],
      connect: h.connect,
      ...oneFile,
      log: () => {},
      error: (m) => errors.push(String(m)),
    });
    expect(code).toBe(1);
    expect(errors.join("\n")).toContain("test_as_ops()");
  });

  it("يميّز «لا يراها» عن «لا يملك تنفيذها» في الرسالة", async () => {
    const unseen = [];
    const forbidden = [];
    await run({
      env,
      argv: [],
      connect: harness({ tap: greenTap, helpersVisible: { present: false, executable: false } })
        .connect,
      ...oneFile,
      log: () => {},
      error: (m) => unseen.push(String(m)),
    });
    await run({
      env,
      argv: [],
      connect: harness({ tap: greenTap, helpersVisible: { present: true, executable: false } })
        .connect,
      ...oneFile,
      log: () => {},
      error: (m) => forbidden.push(String(m)),
    });
    expect(unseen.join("\n")).not.toBe(forbidden.join("\n"));
  });

  /** حارس المنفذ يسبق **كل** اتصال، بما فيه اتصال المالك الجديد. */
  it("لا يفتح أي اتصال — ولا اتصال المالك — على منفذ مجمّع المعاملات 6543", async () => {
    const h = harness({ tap: greenTap });
    await expect(
      run({
        env: {
          DIRECT_URL: "postgres://postgres.ibrahim:adminpw@db.example.net:6543/postgres",
          FOUMN_APP_PASSWORD: "apppw",
        },
        argv: [],
        connect: h.connect,
        ...oneFile,
        ...silent,
      }),
    ).rejects.toThrow(/6543/);
    expect(h.calls).toEqual([]);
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

/**
 * ملف المساعدات نفسه: عقده مع المرفاع مقروء من نصّه، لا من نيّة كاتبه.
 *
 * ثلاثة بنود يعتمد عليها المرفاع ولا يستطيع التحقّق منها وقت التشغيل:
 * أنه **ليس** ملف اختبار (فلا يُدرَج في الحزمة)، وأنه **قابل لإعادة التطبيق**
 * (المرفاع يحمّله في كل تشغيل، ولو كان `create function` خاماً لفشل التشغيل
 * الثاني بـ`already exists`)، وأنه **يمنح دور التطبيق حق التنفيذ** (وإلا
 * حمّله المالك بنجاح ثم فشلت الحزمة بـ`permission denied for function`).
 */
describe("000_helpers.sql", () => {
  const text = readFileSync(join(testsDir, "000_helpers.sql"), "utf8");
  const code = text
    .split(/\r?\n/)
    .filter((l) => !/^\s*--/.test(l))
    .join("\n");

  it("ليس ملف اختبار — لا plan() ولا finish()", () => {
    expect(/\bplan\s*\(/.test(code)).toBe(false);
    expect(/\bfinish\s*\(/.test(code)).toBe(false);
  });

  it("قابل لإعادة التطبيق — كل تعريف بـcreate or replace لا create خام", () => {
    const definitions = code.match(/\bcreate\b[\s\S]*?\bfunction\b/gi) ?? [];
    expect(definitions.length).toBeGreaterThan(0);
    for (const d of definitions) expect(d).toMatch(/create\s+or\s+replace\s+function/i);
  });

  it("يُعرّف الدالتين اللتين تنادِيهما كل ملفات الحزمة", () => {
    expect(code).toMatch(/function\s+test_as_ops\s*\(/);
    expect(code).toMatch(/function\s+test_as\s*\(/);
  });

  it("يمنح دور التطبيق حق تنفيذهما — التحميل بالمالك وحده لا يكفي", () => {
    expect(code).toMatch(/grant\s+execute\s+on\s+function\s+test_as_ops\s*\(\s*\)\s+to\s+foumn_app/i);
    expect(code).toMatch(/grant\s+execute\s+on\s+function\s+test_as\s*\([^)]*\)\s+to\s+foumn_app/i);
  });

  /** العقد الحقيقي على المجلد الحقيقي، لا على قائمة أسماء مُختلَقة. */
  it("يراه المرفاع مساعداً لا اختباراً", () => {
    const names = readdirSync(testsDir);
    expect(selectHelperFiles(names)).toContain("000_helpers.sql");
    expect(selectTestFiles(names)).not.toContain("000_helpers.sql");
  });

  /**
   * التحميل خطوة لها مستفيد فعلي، لا طقس: ملفات في الحزمة تنادي هذه الدوال،
   * وبدونها تفشل بـ`function test_as_ops() does not exist`.
   *
   * «بعض» لا «كل» عن قصد: ملف اختبار قد لا يحتاج سياق دور (تحصين دالة مثلاً)،
   * وتأكيد «كل ملف ينادي المساعدات» يجعل هذا الاختبار يكسر كلما أُضيف ملف
   * مشروع — حارس يصيح على الصحيح لا حارس.
   */
  it("في الحزمة ملفات تنادي المساعدات فعلاً — فتحميلها ليس خطوة بلا مستفيد", () => {
    const callers = selectTestFiles(readdirSync(testsDir)).filter((f) =>
      /\btest_as(_ops)?\s*\(/.test(readFileSync(join(testsDir, f), "utf8")),
    );
    expect(callers.length).toBeGreaterThan(0);
  });
});
