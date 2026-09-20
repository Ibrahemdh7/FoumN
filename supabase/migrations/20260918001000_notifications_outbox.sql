-- مولَّد تلقائياً من packages/db/sql/050_notifications_outbox.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 050_notifications_outbox.sql
-- fn_claim_notifications(): the outbox drain. jobs/notify (a scheduled
-- cron entrypoint outside packages/db) calls this every minute, sends each
-- claimed row through WhatsApp Cloud API / the SMS gateway, then calls
-- fn_mark_notification_sent()/fn_mark_notification_failed(). Spec:
-- "جدول notifications يُملأ بـ trigger ويُفرَّغ بمهمة مجدولة على كرانل
-- كل دقيقة بقفل FOR UPDATE SKIP LOCKED وحالة «قيد الإرسال»، فلا يتكرر
-- إشعار عند تداخل التشغيل."
--
-- FOR UPDATE SKIP LOCKED means two overlapping cron runs (or a slow run
-- still in flight when the next one starts) never claim the same row
-- twice — each just gets whatever the other hasn't already locked.
--
-- ═══════════════════════════════════════════════════════════════════════
-- ⟨outbox-01⟩ سقف المحاولات — القسم 4 من tasks.md
-- ═══════════════════════════════════════════════════════════════════════
-- الخلل الذي يسدّه هذا الملف (السطر 29 في النسخة السابقة):
--
--   or (status = 'sending' and claimed_at < now() - interval '5 minutes')
--
-- شرط **بلا سقف**. صفّ أُرسل فعلاً إلى جوال المستخدم لكن تعثّر تعليمه `sent`
-- — انهيار العامل بين نداء المزوّد وتأكيده، مهلة HTTP، مهلة pg_net عند 25
-- ثانية — يعود مؤهَّلاً للالتقاط كل خمس دقائق **إلى الأبد**. أي رسالة واتساب
-- مكرّرة على المستلم كل خمس دقائق، بلا نهاية وبلا أثر يوقفها.
--
-- والوجه الآخر من الخلل نفسه، معكوساً: `fn_mark_notification_failed()` كانت
-- تضع الحالة `failed` **نهائياً** من أول إخفاق. فالنظام كان يعيد المحاولة
-- إلى ما لا نهاية حيث **لا** ينبغي (نجاح غير مُؤكَّد)، ولا يعيدها أبداً حيث
-- ينبغي (إخفاق عابر: 503 من البوابة، انقطاع شبكة).
--
-- الإصلاح أربع قطع:
--   1. `attempts` عدّاد مُثبَّت في المخطط والـSQL معاً (لا في أحدهما وحده).
--   2. سقف `fn_outbox_max_attempts()` وكنس ما تجاوزه إلى `failed` النهائية.
--   3. تأخير متزايد `fn_outbox_retry_delay()` بدل خمس دقائق ثابتة.
--   4. هوية إرسال ثابتة `fn_notification_send_key()` تمرَّر للمزوّد كمفتاح
--      عدم-تكرار، فإن كانت المحاولة الأولى قد وصلت فعلاً أسقط المزوّد الثانية.
--
-- ─── موجة الإصلاح: «النجاح الصامت» داخل هذا الملف نفسه ─────────────────
-- المراجعة كشفت أن الملف الذي يحرس ضدّ الإرسال المكرّر كان يحمل صنف العيب
-- الذي وُجد لمنعه — دالّتان تُبلّغان بالنجاح وهما لا تفعلان شيئاً:
--   ⟨w4fix-01⟩ `fn_mark_notification_sent` — `returns void` بلا فحص عدد
--      الصفوف: نداء على معرّف لا صفّ له يعود بنجاح تام. صارت ترفع `P0002`
--      عند غياب الصفّ، وتعيد `boolean` يميّز التحوّل من التأكيد المكرّر.
--   ⟨w4fix-02⟩ `fn_mark_notification_failed` — كانت تحرس `sent` ولا تحرس
--      `failed`: صفّ أُنهي نهائياً يُعاد فتحه بتقرير إخفاق ثانٍ. الحالتان
--      النهائيتان تُحرسان معاً الآن.
--   ⟨w4fix-03⟩ (طفيف) كنس المستنفِد صار يقفل بـ`for update skip locked` مثل
--      الالتقاط، فلا يتزاحم تشغيلان متداخلان على الصفوف نفسها.
--
-- ─── ⟨fnw-01⟩ لماذا لم يعد أيٌّ من دوالّ هذا الملف يمسّ `app.fn_write` ───
-- كانت الدوالّ الثلاث (`fn_claim_notifications` ·
-- `fn_mark_notification_sent` · `fn_mark_notification_failed`) تبدأ بـ
-- `perform set_config('app.fn_write', 'on', true)`. وهذا العلم ليس «إذن
-- كتابة» عامّاً: وظيفته الوحيدة أن يُمرّر حرّاس الأعمدة في
-- `010_rls_policies.sql` (`partners.score/type/org_id/cr_number` ·
-- `workers.partner_id/user_id/active` · `turnover_tasks.status/price_*`).
-- ولا دالّة هنا تكتب أيّاً من تلك الجداول — كلّها تكتب `notifications` وحده،
-- ولا حارس عليه إطلاقاً، وهي `security definer` مملوكة لدور الهجرة فتتجاوز
-- RLS بالملكية أصلاً (ولا `force row level security` على الجدول).
--
-- فكان العلم هنا امتيازاً بلا مقابل، وثمنه فادح: `set_config(..., true)`
-- محليّ **بالمعاملة**، و`withRole()` يفتح معاملة واحدة لكل طلب — فتفريغُ
-- طابورٍ واحد كان يُطفئ حارسَي 010 لبقيّة الطلب. أي أن أبعد ملفات الحزمة عن
-- `partners` كان أحد أبواب ⟨ptn-07⟩ و⟨wrk-08⟩.
--
-- والآلية الجديدة تجعل السؤال بلا معنى أصلاً: لم يعد هناك علم منطقي يُرفع،
-- بل **تصريح كتابة لصفٍّ واحد** (`fn_grant_row_write('<جدول>', <معرّف>)`)
-- يُكتب في السطر الملاصق لكتابة محروسة ويستهلكه الحارس لحظة قبوله. فمن لا
-- يكتب عموداً محروساً لا يجد ما يمنحه أصلاً — كدوالّ هذا الملف. القاعدة
-- مفروضة آلياً في `tests/pgtap/060_fn_write_scope.sql`: لا `set_config` على
-- `app.fn_write` في جسم أيّ دالة، ولا منح في دوالّ الطابور الثلاث.
--
-- ⚠️ لماذا لا شيء هنا يمرّ بـ Asia/Riyadh (packages/core/src/time/):
--   كل حساب في هذا الملف هو **مدّة منقضية** على `timestamptz`
--   (`claimed_at <= now() - <interval>`)، والمقارنة على timestamptz مطلقة
--   لحظيّة لا تقويميّة — لا تتأثر بمنطقة زمنية ولا بتغيّر إزاحة. فلا نافذة
--   ولا مهلة SLA ولا حدّ يوم هنا. (لو أُضيفت لاحقاً «ساعات صمت» — لا واتساب
--   بين 00:00 و06:00 بتوقيت الرياض — فذلك حساب تقويمي يجب أن يمرّ بـ
--   `packages/core/src/time/riyadh.ts`. ليس جزءاً من هذا التغيير.)

-- ── 0. العمود `attempts`: شبكة أمان على النسخة الحيّة ───────────────────
-- المصدر المرجعي للعمود هو مخطط Drizzle
-- (`packages/db/src/schema/comms.ts` — جدول `notifications`)، ومنه تولّد
-- `drizzle/0000_*.sql`. الكتلة أدناه ليست تعريفاً ثانياً بل **تسوية**
-- idempotent لنسخة حيّة قد تكون سبقت إعلان العمود: تضيفه إن غاب، وتُصلح
-- الافتراض وقيد عدم-الفراغ إن وُجد ناقصاً.
--
-- درس W3: قيدان عاشا في SQL خامّ وحده وكاد `drizzle-kit push` يُسقطهما.
-- فالاتجاه هنا معكوس عمداً — المخطط يعلن، وهذا الملف يلحق به ولا يسبقه.
--
-- ⚠️ الجدول يحمل صفوفاً على النسخة الحيّة (36 وقت كتابة هذا الملف)، فالعمود
--    يُضاف بافتراض ثابت `0`: في Postgres ≥ 11 لا يُعيد ذلك كتابة الجدول.
alter table notifications add column if not exists attempts integer not null default 0;

do $$
begin
  -- الافتراض: صفر. بدونه يُدرج المُشغِّل صفوفاً بـNULL فتسقط كل مقارنة سقف.
  if not exists (
    select 1
      from pg_attrdef d
      join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
     where d.adrelid = 'public.notifications'::regclass
       and a.attname = 'attempts'
       and pg_get_expr(d.adbin, d.adrelid) = '0'
  ) then
    alter table notifications alter column attempts set default 0;
  end if;

  -- عدم-الفراغ: `attempts >= v_max` مع NULL يعيد NULL لا true، فصفّ بـNULL
  -- لا يُكنس أبداً ولا يُلتقط أبداً — عالق بصمت، وهو الخلل نفسه بوجه آخر.
  if exists (
    select 1 from pg_attribute a
     where a.attrelid = 'public.notifications'::regclass
       and a.attname = 'attempts'
       and not a.attnotnull
  ) then
    update notifications set attempts = 0 where attempts is null;
    alter table notifications alter column attempts set not null;
  end if;

  -- القيد معلَن في Drizzle أيضاً (`notifications_attempts_nonneg`)؛ يُثبَّت
  -- هنا للنسخ التي سبقته.
  if not exists (
    select 1 from pg_constraint
     where conname = 'notifications_attempts_nonneg'
       and conrelid = 'public.notifications'::regclass
  ) then
    alter table notifications
      add constraint notifications_attempts_nonneg check (attempts >= 0);
  end if;
end
$$;

comment on column notifications.attempts is
  'عدد مرات التقاط الصفّ للإرسال. يتزايد داخل fn_claim_notifications() عند كل التقاط، ويُقارن بـ fn_outbox_max_attempts() — عند بلوغه السقف تصير الحالة failed نهائياً ⟨outbox-01⟩.';
comment on column notifications.claimed_at is
  'طابع **آخر محاولة**: لحظة الالتقاط، أو لحظة الإبلاغ عن إخفاق قابل لإعادة المحاولة. منه يُقاس التأخير المتزايد وكشف الصفوف العالقة معاً.';

-- ── 1. ثوابت السياسة: دوالّ نقيّة، لا إعدادات جلسة ──────────────────────
-- ⚠️ عمداً **لا** `current_setting('app.outbox_max_attempts', true)`:
--    القياس الحيّ على النسخة أثبت أن إعداداً غير مضبوط (`app.base_url`،
--    `app.cron_secret`) يُنتج «نجاحاً صامتاً» — ثلاث مهام pg_cron تُبلّغ
--    succeeded وهي لم تُجرِ نداءً واحداً. سقفٌ يقرأ GUC غير مضبوط يسقط إلى
--    NULL فتصير كل مقارنة NULL ولا يُكنس صفّ أبداً: نفس الفخّ بالضبط.
--    القيمة هنا مثبّتة في الكود، ومُراجَعة، ومُختبَرة.

create or replace function fn_outbox_max_attempts()
returns integer
language sql
immutable
set search_path = public, pg_temp
as $$
  -- خمس محاولات. مع التأخير المتزايد أدناه يعني ذلك أن صفّاً يبلغ حالته
  -- النهائية خلال ~15 دقيقة من أول محاولة (1+2+4+8) بدل أن يدور إلى الأبد.
  select 5;
$$;

create or replace function fn_outbox_stuck_after()
returns interval
language sql
immutable
set search_path = public, pg_temp
as $$
  -- أرضية «العامل مات»: أقصر مدة نعتبر بعدها صفّاً في `sending` مهجوراً.
  -- مهلة pg_net المضبوطة في 060 هي 25 ثانية، فخمس دقائق أكثر من عشرة
  -- أضعاف أطول رحلة مشروعة — إعادة التقاط قبلها تعني نسخة ثانية للمستلم.
  select interval '5 minutes';
$$;

create or replace function fn_outbox_retry_delay(p_attempts integer)
returns interval
language sql
immutable
set search_path = public, pg_temp
as $$
  -- تضاعُف من دقيقة واحدة بسقف نصف ساعة: 1، 2، 4، 8، 16 دقيقة.
  --
  -- لماذا لا خمس دقائق ثابتة (السلوك السابق)؟ لأنها خاطئة في الاتجاهين:
  -- تُضيّع خمس دقائق على انقطاع عابر مدّته ثوانٍ، وتطرق مزوّداً معطّلاً
  -- بوتيرة ثابتة لا تخفّ مهما طال العطل. التضاعف يتعافى من الوميض في
  -- دقيقة، ويتراجع إلى 16 دقيقة أمام عطل ممتدّ.
  --
  -- بلا عشوائية (jitter) عمداً: الصفوف تُلتقط دفعةً واحدة بـ`limit` في
  -- مهمة واحدة كل دقيقة، فلا قطيع متزامن يحتاج تبديداً — والعشوائية كانت
  -- ستجعل الاختبار غير حتميّ بلا مقابل.
  select case
    when coalesce(p_attempts, 0) <= 0 then interval '0 seconds'
    else least(
      -- least(p_attempts, 16) يمنع انفجار الأُس على عدّاد شاذ.
      interval '1 minute' * (2 ^ (least(p_attempts, 16) - 1)),
      interval '30 minutes'
    )
  end;
$$;

-- ── 2. هوية الإرسال الثابتة ─────────────────────────────────────────────
-- المفتاح دالّة **نقيّة من المفتاح الأساسي وحده**: لا يذكر `attempts` ولا
-- `claimed_at` ولا `now()`. فهو متطابق حرفياً في المحاولة الأولى والخامسة،
-- وهذا هو بيت القصيد: يُمرَّر إلى حقل عدم-التكرار لدى المزوّد
-- (Unifonic `Reference`، Msegat `msgId`، ترويسة Idempotency-Key على
-- بوّابة تدعمها)، فإن كانت المحاولة الأولى قد وصلت فعلاً أسقط المزوّد
-- الثانية بدل أن يصل المستلم نسخة ثانية.
--
-- ⚠️ عقد على مُستهلك الطابور (jobs/notify): **يجب** أن يمرَّر هذا المفتاح
--    مع كل نداء إرسال. نظيره في TypeScript
--    `notificationSendKey()` في `packages/db/src/schema/notification.ts` —
--    نفس الصيغة حرفياً، حتى لا تتباعد الجهتان.
--
-- ⚠️ حدّ معروف: WhatsApp Cloud API من ميتا لا يوفّر مفتاح عدم-تكرار
--    رسميّاً اليوم. عليها يبقى الحارس الفعلي هو السقف + أرضية «العامل مات»
--    أعلاه، لا المزوّد. المفتاح يُرسل في `biz_opaque_callback_data` ليعود
--    في الـwebhook فيمكن مطابقة التأكيد المتأخر بالصفّ الصحيح.
--
-- البادئة تفصل مفاتيحنا عن مفاتيح أي نظام آخر يشارك حساب المزوّد نفسه.
create or replace function fn_notification_send_key(p_id uuid)
returns text
language sql
immutable
strict
set search_path = public, pg_temp
as $$
  select 'fn-ntf-' || replace(p_id::text, '-', '');
$$;

-- ── 3. الالتقاط: كنس ما استنفد السقف، ثم التقاط المؤهّل وحده ────────────
create or replace function fn_claim_notifications(p_limit integer default 50)
returns setof notifications
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_max integer := fn_outbox_max_attempts();
begin
  perform fn_require_role(array['ops']);

  -- ① الكنس. لا يكفي **استثناء** المستنفِد من الالتقاط: صفّ يبقى `pending`
  --    إلى الأبد يتراكم في الطابور، ولوحة تعدّ `pending` تراه عملاً معلّقاً
  --    لا عملاً انتهى بالفشل. الحالة النهائية تُعلن الفشل بصوت.
  --
  --    الصفّ في `sending` لا يُكنس قبل انقضاء أرضية «العامل مات»: قد يكون
  --    ما زال طائراً في محاولته الأخيرة، وإعلان فشله الآن كذب.
  --
  --    ⟨w4fix-03⟩ الكنس يقفل بـ`for update skip locked` مثل الالتقاط تماماً.
  --    رأس هذا الملف يعد بأن تشغيلين متداخلين «لا يتزاحمان»، وهذا الـ`update`
  --    كان يخرق الوعد: بلا `skip locked` ينتظر صفّاً يقفله تشغيل آخر
  --    (كنسٌ متزامن، أو `fn_mark_notification_failed` على الصفّ نفسه)، ومهمة
  --    الدقيقة تقف على قفل بدل أن تُفرّغ؛ وتحديثان متزامنان على المجموعة
  --    نفسها بلا ترتيب مضمون يفتحان باب تجمّد متبادل (deadlock). التخطّي هنا
  --    لا يُضيع صفّاً: من يقفله إمّا يُنهيه بنفسه، أو يتراجع فيعود الصفّ
  --    مؤهَّلاً لكنس الدقيقة التالية.
  update notifications n
     set status = 'failed',
         last_error =
           case
             when n.last_error is null or n.last_error = '' then ''
             else n.last_error || ' | '
           end
           || format('استُنفد سقف المحاولات (%s) بلا تأكيد إرسال', v_max)
   where n.id in (
     select s.id
       from notifications s
      where s.attempts >= v_max
        and s.status in ('pending', 'sending')
        and (
          s.status = 'pending'
          or coalesce(s.claimed_at, '-infinity'::timestamptz) <= now() - fn_outbox_stuck_after()
        )
        for update skip locked
   );

  -- ② الالتقاط.
  return query
    update notifications
       set status = 'sending',
           claimed_at = now(),
           attempts = attempts + 1
     where id in (
       select c.id
         from notifications c
        where c.attempts < v_max
          and (
            -- لم يُحاوَل بعد، أو أُبلغ عن إخفاق قابل للإعادة وانقضى تأخيره.
            (
              c.status = 'pending'
              and (
                c.claimed_at is null
                or c.claimed_at <= now() - fn_outbox_retry_delay(c.attempts)
              )
            )
            -- عالق في `sending`: عامله مات أو انقطع قبل أن يؤكّد. لا يُعاد
            -- التقاطه قبل **الأطول** من أرضية «العامل مات» وتأخير المحاولة،
            -- فلا تُختصر أيٌّ من الحمايتين بالأخرى.
            or (
              c.status = 'sending'
              and c.claimed_at is not null
              and c.claimed_at <= now() - greatest(
                    fn_outbox_stuck_after(),
                    fn_outbox_retry_delay(c.attempts)
                  )
            )
          )
        order by c.created_at
        limit p_limit
        for update skip locked
     )
    returning *;
end;
$$;

-- ── 4. تأكيد الإرسال ────────────────────────────────────────────────────
-- ⟨w4fix-01⟩ «النجاح الصامت» — العيب نفسه الذي وُجدت W4 لمنعه، داخلها.
--
-- النسخة السابقة كانت:
--
--   update notifications set … where id = p_id and status <> 'sent';
--
-- بـ`returns void` وبلا فحص لعدد الصفوف المتأثّرة. و`update` لا يطابق شيئاً
-- **ليس خطأ** في Postgres: صفر صفوف نتيجة مشروعة تماماً. فنداء على معرّف لا
-- وجود له — خطأ في المُستدعي، معرّف من دفعة سابقة، جدول أُفرِغ — كان يعود
-- بنجاح تام. يشطب مُستهلك الطابور الرسالة من دفتره ظانّاً أنها صارت `sent`،
-- بينما الصفّ ما زال `sending` ⇒ تُعاد مطالبته بعد أرضية «العامل مات» ⇒
-- **نسخة ثانية على جوال المستخدم**، وهو بالضبط الضرر الذي يحرسه بقيّة الملف.
--
-- القرار: **الاثنان معاً، لا أحدهما**، لأن لكلٍّ وظيفة لا تؤدّيها الأخرى:
--   · **استثناء** عند غياب الصفّ (`P0002` — نفس عقد `fn_lock_task` في 020).
--     قيمة راجعة وحدها ليست حارساً: في SQL يُكتب `select fn_…(id);` فتُهمل
--     القيمة بلا تحذير، ولا شيء في اللغة يُلزم بفحصها. الاستثناء هو الإلزام
--     الوحيد الذي لا يُهمَل، وهو المطلوب هنا لأن الحالة **خطأ**: معرّف بلا صفّ
--     يعني أن الرسالة التي ظنّها المُستدعي مُعلَّمة ليست في الطابور أصلاً.
--   · **قيمة راجعة منطقية** فوقه: `true` = هذا النداء هو من نقل الصفّ إلى
--     `sent`؛ `false` = كان `sent` سلفاً فلم يتغيّر شيء. التأكيد المكرّر ليس
--     خطأً — إنه بالضبط ما تُنتجه هوية الإرسال الثابتة أعلاه (إعادة تسليم
--     webhook، محاولتان وصلتا) — فلا يُرفع له استثناء، ويبقى المُستدعي قادراً
--     على تمييزه في عدّاداته بلا استعلام ثانٍ.
--   · و`get diagnostics … row_count` حارساً أخيراً: الصفّ مقفول بـ`for update`
--     فالعدد واحد قطعاً — وإن لم يكن، فذلك فرضٌ انكسر ويجب أن يُسمع لا أن
--     يُبتلع. هذا هو الفحص الذي غيابه صنع الخلل.
--
-- ⚠️ عمداً **ليست** `strict`: دالّة `strict` تعيد NULL بلا تنفيذ جسمها على
--    وسيط NULL — «نجاح صامت» بصيغة أخرى. `p_id` فارغ يبلغ الجسم فيرفع
--    استثناء «غير موجود» شأنه شأن أي معرّف لا يقابله صفّ.
--
-- ⚠️ نوع القيمة الراجعة تغيّر (`void` ⇒ `boolean`) و`create or replace` لا
--    يغيّره (42P13)، فيُسقَط التوقيع القديم صراحةً ليمرّ الملف على نسخة حيّة
--    تحمل النسخة السابقة. المنح أسفل الملف يُعاد بعد الإسقاط.
drop function if exists fn_mark_notification_sent(uuid);

create or replace function fn_mark_notification_sent(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status notification_status;
  v_rows   integer;
begin
  perform fn_require_role(array['ops']);

  -- الوجود حقيقة تُفحص لا تُفترض. والقفل يمنع تقرير إخفاق متزامن من التسلّل
  -- بين القراءة والكتابة.
  select status into v_status from notifications where id = p_id for update;
  if not found then
    raise exception 'notification % not found', p_id using errcode = 'P0002';
  end if;

  -- تأكيد ثانٍ على صفّ مؤكَّد: لا عمل ولا خطأ. و`coalesce(sent_at, now())`
  -- أدناه يكمل الضمان: `sent_at` يبقى لحظة **أول** تأكيد.
  if v_status = 'sent' then
    return false;
  end if;

  -- ⚠️ `failed` **لا** تُستثنى هنا، بخلاف fn_mark_notification_failed أدناه.
  --    الأمر ليس سهواً بل لا-تماثل مقصود: الوصول حقيقة حدثت. صفّ كنسه السقف
  --    إلى `failed` ثم أكّد المزوّد وصول إحدى محاولاته يُسجَّل `sent` — أصدق
  --    للدفتر، وبلا خطر إرسال إضافي (الحالتان معاً غير قابلتين للالتقاط).
  update notifications
     set status  = 'sent',
         sent_at = coalesce(sent_at, now())
   where id = p_id;

  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception
      'fn_mark_notification_sent(%): الصفوف المتأثّرة % لا 1 — لم يُعلَّم الإشعار مُرسَلاً',
      p_id, v_rows
      using errcode = '22023';
  end if;

  return true;
end;
$$;

-- ── 5. الإبلاغ عن الإخفاق: عابر ⇒ إعادة، دائم أو مستنفِد ⇒ نهائي ────────
-- التوقيع تغيّر (أُضيف `p_permanent`، وصار للدالة قيمة راجعة)، فيُسقَط
-- التوقيع القديم صراحةً: معامل بافتراض لا يستبدل الدالة السابقة بل يُنشئ
-- حِملاً زائداً، فيصير نداء الوسيطين ملتبساً (42725).
drop function if exists fn_mark_notification_failed(uuid, text);
drop function if exists fn_mark_notification_failed(uuid, text, boolean);

create or replace function fn_mark_notification_failed(
  p_id uuid,
  p_error text,
  p_permanent boolean default false
)
returns notification_status
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row  notifications;
  v_next notification_status;
begin
  perform fn_require_role(array['ops']);

  select * into v_row from notifications where id = p_id for update;
  -- ⟨w4fix-04⟩ الوسيط `p_id` كان **ناقصاً** بعد نصّ التنسيق: `raise` بعلامة
  --    `%` بلا وسيط يقابلها يفشل وقت التنفيذ بـ«too few parameters specified
  --    for RAISE» (42601) بدل P0002 المقصود — أي أن مسار الخطأ نفسه كان
  --    مكسوراً، ولم يكن ليظهر إلا يوم يُنادى بمعرّف غير موجود: عندها يتلقّى
  --    المُستدعي خطأً داخلياً لا يسمّي السبب ولا المعرّف.
  if not found then
    raise exception 'notification % not found', p_id using errcode = 'P0002';
  end if;

  -- ⟨w4fix-02⟩ الحالتان النهائيتان تُحرسان **معاً**. النسخة السابقة حرست
  -- `sent` وحدها، فبقي نصف الباب مفتوحاً:
  --
  --   · `sent` — تأكيد إرسال سبق تقرير الإخفاق (webhook وصل قبل أن يستيقظ
  --     العامل من مهلته). الوصول حقيقة حدثت، فلا تُمحى بتقرير متأخر.
  --
  --   · `failed` — صفّ أُنهي **نهائياً** بـ`p_permanent => true` (قالب غير
  --     معتمد · رقم غير صالح · 4xx) وعدّاده ما زال تحت السقف كان يُعاد فتحه
  --     بتقرير إخفاق ثانٍ: يحسب `case` أدناه `attempts < v_max` فيعيده
  --     `pending` بطابع محاولة جديد ⇒ يلتقطه التفريغ التالي ⇒ يُطرق المزوّد
  --     بخطأ يُعرف أنه لن يتغيّر، و`last_error` الأصلي (السبب الدائم) يُطمس
  --     بالسبب العابر فيضيع أثر الإنهاء. وتقرير ثانٍ ليس فرضاً نظرياً: إعادة
  --     تسليم webhook، أو مُستهلك أعاد محاولته على دفتره بعد انقطاع.
  --
  -- الحالة النهائية تُعاد كما هي: المُستدعي يرى `failed` فيعرف أن لا إعادة.
  if v_row.status in ('sent', 'failed') then
    return v_row.status;
  end if;

  v_next := case
    -- إخفاق دائم يعرفه المُستدعي من ردّ المزوّد (قالب غير معتمد، رقم غير
    -- صالح، 4xx): إعادة المحاولة عليه هدرٌ محض و**خمس فرص إضافية للتكرار**.
    when p_permanent then 'failed'::notification_status
    when v_row.attempts >= fn_outbox_max_attempts() then 'failed'::notification_status
    else 'pending'::notification_status
  end;

  -- `claimed_at = now()` يجعل التأخير يُقاس من **نهاية** المحاولة المخفقة
  -- لا من بدايتها: نداء استغرق ثلاث دقائق قبل أن يفشل كان سيبتلع معظم
  -- تأخيره فيُعاد فوراً.
  update notifications
     set status     = v_next,
         last_error = p_error,
         claimed_at = case when v_next = 'pending' then now() else claimed_at end
   where id = p_id;

  return v_next;
end;
$$;

-- ── 6. الصلاحيات ────────────────────────────────────────────────────────
-- Postgres يمنح EXECUTE للعموم افتراضياً على كل دالة جديدة. الثلاث الأولى
-- SECURITY DEFINER وتكتب في الطابور، فتُسحب من العموم صراحةً ولا يبقى إلا
-- دور التطبيق (ويبقى `fn_require_role(array['ops'])` حارساً ثانياً داخلها).
revoke all on function fn_claim_notifications(integer) from public;
revoke all on function fn_mark_notification_sent(uuid) from public;
revoke all on function fn_mark_notification_failed(uuid, text, boolean) from public;

grant execute on function fn_claim_notifications(integer) to foumn_app;
grant execute on function fn_mark_notification_sent(uuid) to foumn_app;
grant execute on function fn_mark_notification_failed(uuid, text, boolean) to foumn_app;

-- دوالّ السياسة نقيّة بلا قراءة أو كتابة: تُمنح لدور التطبيق صراحةً
-- (يحتاجها المُرسل والحزمة معاً) وتُسحب من العموم للاتّساق.
revoke all on function fn_outbox_max_attempts() from public;
revoke all on function fn_outbox_stuck_after() from public;
revoke all on function fn_outbox_retry_delay(integer) from public;
revoke all on function fn_notification_send_key(uuid) from public;

grant execute on function fn_outbox_max_attempts() to foumn_app;
grant execute on function fn_outbox_stuck_after() to foumn_app;
grant execute on function fn_outbox_retry_delay(integer) to foumn_app;
grant execute on function fn_notification_send_key(uuid) to foumn_app;
