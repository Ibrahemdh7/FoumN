/**
 * notification.ts — سياسة إعادة المحاولة للصندوق الصادر ⟨`outbox-01`⟩
 *
 * ⚠️ **هذا الملف لا يُعرّف جدولاً.** جدول `notifications` (ومعه عمود
 * `attempts`: `integer`، `notNull`، افتراضه `0`، وقيده
 * `notifications_attempts_nonneg`) مُعلَن في `./comms.ts` بجوار
 * `whatsapp_inbound`، وهو المصدر المرجعي الذي يقرأه `drizzle-kit`.
 * تكرار `pgTable("notifications", ...)` هنا يُنتج جدولين بالاسم نفسه في
 * مخطط Drizzle ويكسر التوليد — فلا تفعل، ولا تُضف هذا الملف إلى
 * `export *` في `./index.ts` (لا شيء فيه من نوع جدول أصلاً).
 *
 * ما يعيش هنا: **ثوابت سياسة إعادة المحاولة ودالّة مفتاح الإرسال**، نظيراً
 * حرفياً لما في `packages/db/sql/050_notifications_outbox.sql`. السبب درس
 * W3 معكوساً: هناك كان القيد يعيش في SQL خامّ وحده فكاد المخطّط يُسقطه؛
 * وهنا يعيش **السلوك** في SQL، والمُستهلك (`jobs/notify` في `apps/web`)
 * يحتاج القيم نفسها ليحسب مهلاته ويمرّر مفتاح عدم-التكرار. نسخة ثانية
 * مكتوبة يدوياً في TypeScript هي بالضبط ما يتباعد بصمت، فهذه هي النسخة
 * الوحيدة المسموح للتطبيق باستيرادها:
 *
 *   import { OUTBOX_MAX_ATTEMPTS, notificationSendKey }
 *     from "@foumn/db/schema/notification";
 *
 * ⚠️ أي تغيير لقيمة هنا يُغيَّر في `sql/050_notifications_outbox.sql` في
 *    نفس الالتزام، والعكس. الحزمة `tests/pgtap/051_outbox_retry.sql` تحرس
 *    الجهة الـSQL؛ لا شيء يحرس التطابق بين الجهتين إلا المراجعة.
 *
 * ⚠️ لا حساب تقويمي هنا: كل قيمة أدناه **مدّة** بالميلي ثانية، لا لحظة ولا
 *    نافذة. المدد لا تحتاج `Asia/Riyadh`. أي منطق يقرّر «متى» بمعنى تقويمي
 *    (ساعات صمت، حدّ يوم عمل) يمرّ بـ`packages/core/src/time/riyadh.ts`.
 */

/** المقابل: `fn_outbox_max_attempts()`. */
export const OUTBOX_MAX_ATTEMPTS = 5;

/** المقابل: `fn_outbox_stuck_after()` — أرضية «مات عامل الإرسال». */
export const OUTBOX_STUCK_AFTER_MS = 5 * 60_000;

/** المقابل: أساس التضاعف في `fn_outbox_retry_delay()`. */
export const OUTBOX_RETRY_BASE_MS = 60_000;

/** المقابل: سقف التضاعف في `fn_outbox_retry_delay()`. */
export const OUTBOX_RETRY_CAP_MS = 30 * 60_000;

/** البادئة في `fn_notification_send_key()`. */
export const NOTIFICATION_SEND_KEY_PREFIX = "fn-ntf-";

/**
 * التأخير قبل المحاولة التالية بعد `attempts` محاولة سابقة — نظير
 * `fn_outbox_retry_delay(integer)`: تضاعُف من دقيقة بسقف نصف ساعة
 * (1، 2، 4، 8، 16 دقيقة)، و**صفر** لصفّ لم يُحاوَل بعد.
 */
export function outboxRetryDelayMs(attempts: number): number {
  if (!Number.isFinite(attempts) || attempts <= 0) return 0;
  // `Math.min(attempts, 16)` يطابق `least(p_attempts, 16)` في SQL: حارس ضدّ
  // انفجار الأُس على عدّاد شاذ، لا سلوك منتَظر.
  const exponent = Math.min(Math.trunc(attempts), 16) - 1;
  return Math.min(OUTBOX_RETRY_BASE_MS * 2 ** exponent, OUTBOX_RETRY_CAP_MS);
}

/**
 * هل استنفد الصفّ سقفه؟ نظير الشرط `attempts >= fn_outbox_max_attempts()`
 * الذي يكنس الصفّ إلى `failed` داخل `fn_claim_notifications()`.
 */
export function outboxAttemptsExhausted(attempts: number): boolean {
  return attempts >= OUTBOX_MAX_ATTEMPTS;
}

/**
 * هوية الإرسال الثابتة — نظير `fn_notification_send_key(uuid)` حرفياً.
 *
 * دالّة نقيّة من مُعرّف الصفّ وحده: لا `attempts` ولا وقت ولا عشوائية. فهي
 * متطابقة في المحاولة الأولى والخامسة، وهذا هو الغرض — تُمرَّر إلى حقل
 * عدم-التكرار لدى المزوّد (Unifonic `Reference`، Msegat `msgId`، أو ترويسة
 * `Idempotency-Key` على بوّابة تدعمها)، فإن كانت المحاولة الأولى قد وصلت
 * المستلم فعلاً أسقط المزوّد الثانية.
 *
 * ⚠️ WhatsApp Cloud API لا يوفّر مفتاح عدم-تكرار رسميّاً اليوم. عليها
 *    يُرسل المفتاح في `biz_opaque_callback_data` ليعود في الـwebhook
 *    فتُطابَق التأكيدات المتأخرة بصفّها الصحيح — والحارس الفعلي ضد التكرار
 *    يبقى السقف وأرضية العامل الميت في قاعدة البيانات، لا المزوّد.
 */
export function notificationSendKey(id: string): string {
  return NOTIFICATION_SEND_KEY_PREFIX + id.replace(/-/g, "");
}
