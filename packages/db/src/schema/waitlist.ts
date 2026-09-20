import { sql } from "drizzle-orm";
import {
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * waitlist_signups — تسجيلات قائمة الانتظار من الصفحة التسويقية.
 *
 * ⚠️ **الجدول حيّ ومطلوب الآن.** `apps/landing` منشور على
 * https://foumn-landing-4r9gql.cranl.net ويكتب إلى `waitlist_signups` عبر
 * PostgREST بمفتاح الخدمة (`apps/landing/src/lib/waitlist-store.ts`). قبل
 * وجود هذا الجدول كان كل تسجيل حقيقي يعود **502** — الفشل الصاخب سلوك
 * مقصود ⟨`wl-03`⟩، لكنه يعني صفحة معطّلة لزوّار حقيقيين.
 *
 * ── الشكل مشتقّ من المستهلك، لا مخمَّن ──────────────────────────────────
 * الأعمدة الخمسة القابلة للكتابة هي **حرفياً** مفاتيح `row` في
 * `saveWaitlistSignup()`، وأنواعها من `waitlistSchema` (zod) في
 * `apps/landing/src/lib/waitlist-schema.ts`:
 *
 *   name   ← z.string().trim().min(2).max(100)
 *   phone  ← رقم جوال سعودي، مُطبَّع إلى E.164 (`+9665XXXXXXXX`) في الطبقة
 *   city   ← z.string().trim().min(2).max(80)
 *   units  ← z.coerce.number().int().min(1).max(999)
 *   role   ← z.enum(["host", "partner"])
 *
 * لا عمود سادس. **الحد الأدنى من الجمع** ثابت مشروع، وهذه بيانات شخصية
 * (اسم + جوال) تخضع لـPDPL: كل عمود يُضاف هنا يصير التزاماً قانونياً، لا
 * حقلاً في نموذج. لا `utm_source` ولا `ip` ولا `user_agent` ولا `notes`
 * حتى يطلبها مستهلك فعلي ويُقرّ جمعها.
 *
 * ── لماذا `role` ليس `app_role` ────────────────────────────────────────
 * `waitlist_role` تعداد **منفصل** عمداً عن `appRoleEnum`
 * (`host_owner` | `partner_admin` | `worker` | `ops`). ما يختاره الزائر في
 * النموذج هو **نيّة تسجيل** (`host` أو `partner`)، لا دور نظام: الزائر لا
 * حساب له ولا عضوية ولا صلاحية. خلط المفهومين في تعداد واحد يجعل صفّاً في
 * جدول تسويقي يبدو كأنه يحمل دوراً أمنياً — وهو بالضبط الالتباس الذي تقوم
 * عليه أخطاء الصلاحيات. القيم هنا نسخة طبق الأصل من `waitlistRoles` في
 * `apps/landing/src/lib/waitlist-schema.ts`؛ `apps/landing` لا تعتمد على
 * `@foumn/db` عمداً (انظر رأس `waitlist-store.ts`)، فلا شيء يحرس التطابق
 * بين الجهتين إلا المراجعة — أي تغيير هنا يُغيَّر هناك في نفس الالتزام.
 *
 * ── الوقت ───────────────────────────────────────────────────────────────
 * `created_at` لحظة مطلقة (`timestamptz` من `now()`)، لا نافذة ولا مهلة
 * SLA — فلا تمرّ بـ`packages/core/src/time/riyadh.ts`. عرضُها بتوقيت
 * الرياض شأن جهة القراءة في `apps/web`.
 *
 * ── السياسات ────────────────────────────────────────────────────────────
 * RLS (وَ`force`) والمنح والقيود التشغيلية في
 * `packages/db/sql/070_waitlist_signups.sql`. القراءة لدور `ops` وحده،
 * ولا سياسة `INSERT` لأي دور تطبيق.
 */
export const waitlistRoleEnum = pgEnum("waitlist_role", ["host", "partner"]);

export const waitlistSignups = pgTable(
  "waitlist_signups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** اسم الزائر كما كتبه — بيانات شخصية. */
    name: text("name").notNull(),
    /** جوال سعودي بصيغة E.164 (`+9665XXXXXXXX`) — التطبيع في الطبقة، لا هنا. */
    phone: text("phone").notNull(),
    city: text("city").notNull(),
    /** عدد الوحدات المفروشة التي يديرها الزائر. */
    units: integer("units").notNull(),
    /** اختيار الزائر في النموذج — **ليس** دور نظام. انظر الرأس. */
    role: waitlistRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // `05XXXXXXXX` و`+9665XXXXXXXX` يُطبَّعان إلى شكل واحد قبل الوصول هنا،
    // فهذا القيد هو ما يمنع نفس الزائر من الدخول مرتين. وهو أيضاً مصدر الـ
    // 409 التي تترجمها الطبقة إلى `{ ok: true, outcome: "duplicate" }`:
    // إسقاطه لا يكسر الإدراج، بل يحوّل «موجود مسبقاً» إلى صفوف مكرّرة بصمت.
    uniqueIndex("waitlist_signups_phone_uq_idx").on(t.phone),
    // نظير `min(1).max(999)` في zod. النموذج يتحقّق، لكن مسار الخادم يكتب
    // بمفتاح الخدمة — فالقيد هنا هو ما يبقى إن كُتب صفّ من خارج النموذج.
    check("waitlist_signups_units_range", sql`units between 1 and 999`),
  ],
);

export type WaitlistSignup = typeof waitlistSignups.$inferSelect;
export type NewWaitlistSignup = typeof waitlistSignups.$inferInsert;
