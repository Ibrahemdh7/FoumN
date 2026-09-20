-- مولَّد تلقائياً من packages/db/sql/021_function_reveal_access_code.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 021_function_reveal_access_code.sql
-- fn_reveal_access_code(): the ONLY sanctioned read path for
-- properties.access_secret_encrypted. Spec ("الأمان والامتثال"):
--   "كود الدخول: يُشفَّر تطبيقياً بمفتاح خارج قاعدة البيانات، ويُقرأ عبر
--    دالة SECURITY DEFINER تشترط حدث «وصلت» داخل النافذة، وتسجّل القراءة."
--
-- `foumn_app` has **no** column privilege on properties.access_secret_encrypted
-- (see 011) — this function is the whole door. The database never holds the
-- encryption key: it stores ciphertext and hands it back only when every one
-- of these holds, each checked explicitly and each failing **closed**:
--
--   1. a caller role is established, and it is `worker` or `ops`,
--   2. a caller user identity is established (the read must be attributable),
--   3. for a `worker`, a worker identity is established AND it is the task's
--      assigned worker,
--   4. the task is still live — `en_route` or `in_progress`, never after,
--   5. **now()** falls inside [window_start, window_end],
--   6. an `arrived` event exists for the task,
--   7. that `arrived` event is no older than fn_access_code_reveal_ttl().
--
-- و**الكشف الناجح** يُسجَّل في كليهما — task_events (حدث 'access_code_read')
-- و audit_log — فتكرار القراءات الناجحة وتوقيتها المريب مرئيان للعمليات.
--
-- ⚠️ أمّا **المحاولة المرفوضة فلا ينجو سجلّها**: مسارات الرفض أدناه تكتب
-- الصفّين ثم تنفّذ `raise exception`، والاستثناء يُرجع المعاملة (أو نقطة
-- الحفظ إن كان المستدعي يلتقطه في بلوك `exception`) فيمحو ما كُتب معها. لا
-- مخرج من هذا داخل المعاملة نفسها: التسجيل الناجي يحتاج معاملة مستقلة
-- (dblink / pg_background) — تبعية لا تُضاف لأجل سطر سجلّ. فتسجيل المحاولات
-- المرفوضة **مسؤولية طبقة التطبيق**: تلتقط الـ errcode ونصّ الخطأ وتكتبهما
-- خارج المعاملة الفاشلة. اختبار 032 يوثّق القيد نفسه ولا يفحص صفوف الرفض.
--
-- ── ما تغيّر في 0003 (إحكام الأساس التشغيلي) ────────────────────────────
-- ⟨rev-02⟩ كان الشرط يقارن **زمن حدث `arrived`** بالنافذة لا الزمن الحالي،
--   ولا يفحص حالة المهمة إطلاقاً ⇒ العامل المُسنَد يقرأ كود الباب إلى الأبد
--   بعد انتهاء المهمة، ما دام حدث وصول واحد قديم مسجّلاً داخل النافذة.
--   أُضيفت البوابات 4 و5 و7.
-- ⟨rev-05⟩ كانت فحوص الهوية تستعمل `<>` و`not in` مقابل قيم قد تكون NULL،
--   و`NULL <> x` تعطي NULL لا false، و`if NULL` = false ⇒ الفحص **يسقط
--   مفتوحاً**. صارت كل مقارنة `is distinct from`، وكل هوية غائبة تُرفض صراحةً
--   في مقدّمة الدالة: لا هوية ⇒ رفض فوري، لا استنتاج.
-- ⟨rev-06⟩ `search_path` صار `public, pg_temp`: دالة SECURITY DEFINER بلا
--   `pg_temp` قد تُحلّ كائناً زرعه المستدعي في مخططه المؤقّت باسم مطابق.
-- ⟨rev-07⟩ كان الرأس يزعم أن «كل نداء — ناجح أو مرفوض — يُسجَّل». غير صحيح:
--   الاستثناء يُرجع المعاملة فيمحو صفوف الرفض. صُحِّح الزعم أعلاه بدل
--   الادّعاء بضمان غير قائم — سجلّ أمني موعود ولا يوجد أسوأ من لا سجلّ.
-- ⟨rev-08⟩ لم يكن هناك `revoke ... from public` قبل المنح. PostgreSQL يمنح
--   EXECUTE لـ PUBLIC تلقائياً على كل دالة جديدة، فالمنح لـ `foumn_app`
--   كان بلا أثر عملي والدالة مستدعاة من أي دور متصل. أُضيف السحب أدناه.
--
-- ⚠️ الزمن: `window_start` و`window_end` و`now()` كلها `timestamptz`، أي
-- لحظات مطلقة — فمقارنتها لا تحتاج أي تحويل منطقة، والتحويل اليدوي هنا خطأ.
-- منطقة Asia/Riyadh هي عُرف **بناء** النافذة (030 يبنيها بـ
-- `at time zone 'Asia/Riyadh'` من `checkout_time`/`checkin_time`) وعُرف
-- **عرضها**: كل رسالة خطأ وكل صفّ تدقيق أدناه يحمل الوقت بساعة الرياض
-- بالمحوّل نفسه المستعمل في 010 و030 و040، لا بحساب يدوي.

-- المهلة العليا للكشف: أطول تنفيذ متوقَّع (`deep` = 180 دقيقة في 030
-- `fn_expected_execution_minutes`) + ساعة احتياط. تُقاس من حدث «وصلت»، فهي
-- سقف مستقل عن طول النافذة: نافذة الدوران قد تمتد 24–28 ساعة (مغادرة اليوم
-- إلى وصول الغد)، وكود الباب لا يجوز أن يبقى مقروءاً طوالها لأن حدث وصول
-- واحد سُجّل في أولها.
--
-- قيمة ثابتة مقصودة، لا اشتقاق من fn_expected_execution_minutes: هذا الملف
-- (021) يُطبَّق **قبل** 030 الذي يعرّفها، ودالة SQL يُفحص جسمها عند الإنشاء.
create or replace function fn_access_code_reveal_ttl()
returns interval
language sql
immutable
set search_path = public, pg_temp
as $$
  select interval '4 hours';
$$;

comment on function fn_access_code_reveal_ttl() is
  'المهلة العليا لبقاء كود الدخول مقروءاً بعد حدث «وصلت» — سقف مستقل عن طول نافذة المهمة.';

create or replace function fn_reveal_access_code(p_task_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := current_app_role();
  v_actor text := current_app_user();
  v_scope uuid := current_app_org();
  v_now timestamptz := now();
  v_task turnover_tasks;
  v_arrived_at timestamptz;
  v_expires_at timestamptz;
  v_secret text;
  v_now_riyadh text;
  v_window_riyadh text;
begin
  -- ── 1. هوية مُثبَتة قبل أي استنتاج ⟨rev-05⟩ ───────────────────────────
  -- `NULL not in ('worker','ops')` تعطي NULL، و`if NULL then` = false: فحص
  -- الدور وحده كان يسقط مفتوحاً لجلسة بلا أي دور مضبوط.
  if v_role is null then
    raise exception 'fn_reveal_access_code refused: no role established for this caller' using errcode = '42501';
  end if;
  if v_role not in ('worker', 'ops') then
    raise exception 'fn_reveal_access_code is for worker/ops only' using errcode = '42501';
  end if;
  -- الكشف يجب أن يكون منسوباً إلى شخص بعينه (المواصفة: "recorded with the
  -- worker's identity"). صفّ تدقيق بهوية «unknown» ليس تسجيلاً.
  if v_actor is null then
    raise exception 'fn_reveal_access_code refused: no user identity established for this caller' using errcode = '42501';
  end if;

  select * into v_task from turnover_tasks where id = p_task_id;
  if not found then
    raise exception 'task % not found', p_task_id using errcode = 'P0002';
  end if;

  -- ── 2. الملكية تفشل **مغلقة** ⟨rev-05⟩ ────────────────────────────────
  -- `assigned_worker_id <> current_app_org()` تعطي NULL حين تكون أيّ من
  -- الجهتين NULL (هوية عامل فارغة، أو مهمة بلا عامل مُسنَد) ⇒ كانت تمرّ.
  if v_role = 'worker' then
    if v_scope is null then
      raise exception 'fn_reveal_access_code refused: no worker identity established for this caller' using errcode = '42501';
    end if;
    if v_task.assigned_worker_id is distinct from v_scope then
      raise exception 'task % is not assigned to this worker', p_task_id using errcode = '42501';
    end if;
  end if;

  v_now_riyadh := to_char(v_now at time zone 'Asia/Riyadh', 'YYYY-MM-DD HH24:MI');
  v_window_riyadh := to_char(v_task.window_start at time zone 'Asia/Riyadh', 'YYYY-MM-DD HH24:MI')
    || ' .. ' || to_char(v_task.window_end at time zone 'Asia/Riyadh', 'YYYY-MM-DD HH24:MI');

  -- ── 3. المهمة ما زالت حيّة ⟨rev-02⟩ ───────────────────────────────────
  -- "SHALL stop revealing it as soon as the task reaches `completed`,
  --  `verified`, `billed`, or `cancelled` ... whichever happens first".
  -- لا استثناء لدور العمليات: استثناؤه يُعيد فتح الباب الدائم نفسه، وهو
  -- الباب الذي وُجدت هذه البوابة لإغلاقه.
  --
  -- ⚠️ ⟨rev-07⟩ كتابة الرفض هنا — وفي البوابتين 5 و6 أدناه — **لا تنجو**:
  -- الـ `raise` التالي لها يُرجع المعاملة فيمحوها. تُترك لأنها الموضع
  -- الصحيح لو صار التسجيل عبر معاملة مستقلة، ولأن `jsonb` الرفض هو مرجع
  -- الحقول التي يجب أن تسجّلها طبقة التطبيق من نصّ الخطأ. لا تعتمد عليها
  -- كأثر تدقيق — الأثر الناجي هو سجلّ التطبيق وحده.
  if v_task.status not in ('en_route', 'in_progress') then
    perform fn_append_task_event(p_task_id, 'access_code_read_denied', v_actor,
      jsonb_build_object('reason', 'task_not_live', 'status', v_task.status::text, 'at_riyadh', v_now_riyadh));
    insert into audit_log (actor_id, "table", row_id, reason, after)
      values (v_actor, 'properties', v_task.property_id, 'access_code_read_denied: task not live',
              jsonb_build_object('task_id', p_task_id, 'status', v_task.status::text, 'at_riyadh', v_now_riyadh));
    raise exception 'access code for task % cannot be read: task status is %, expected en_route or in_progress',
      p_task_id, v_task.status
      using errcode = '22023';
  end if;

  -- ── 4. الزمن **الحالي** داخل النافذة ⟨rev-02⟩ ─────────────────────────
  -- "the decision compares the current time against the window, not the time
  --  of any earlier action the worker performed".
  if v_now < v_task.window_start or v_now > v_task.window_end then
    perform fn_append_task_event(p_task_id, 'access_code_read_denied', v_actor,
      jsonb_build_object('reason', 'outside_window', 'at_riyadh', v_now_riyadh, 'window_riyadh', v_window_riyadh));
    insert into audit_log (actor_id, "table", row_id, reason, after)
      values (v_actor, 'properties', v_task.property_id, 'access_code_read_denied: outside window',
              jsonb_build_object('task_id', p_task_id, 'at_riyadh', v_now_riyadh, 'window_riyadh', v_window_riyadh));
    raise exception 'access code for task % cannot be read: the current time % is outside the task window [%] (Asia/Riyadh)',
      p_task_id, v_now_riyadh, v_window_riyadh
      using errcode = '22023';
  end if;

  -- ── 5. حدث «وصلت» موجود ───────────────────────────────────────────────
  select at into v_arrived_at
  from task_events
  where task_id = p_task_id and type = 'arrived'
  order by at desc
  limit 1;

  if v_arrived_at is null then
    perform fn_append_task_event(p_task_id, 'access_code_read_denied', v_actor,
      jsonb_build_object('reason', 'no_arrived_event', 'at_riyadh', v_now_riyadh));
    insert into audit_log (actor_id, "table", row_id, reason, after)
      values (v_actor, 'properties', v_task.property_id, 'access_code_read_denied: no arrived event',
              jsonb_build_object('task_id', p_task_id, 'at_riyadh', v_now_riyadh));
    raise exception 'access code for task % cannot be read before an "arrived" event is recorded', p_task_id
      using errcode = '22023';
  end if;

  -- ── 6. المهلة العليا منذ «وصلت» ⟨rev-02⟩ ──────────────────────────────
  v_expires_at := v_arrived_at + fn_access_code_reveal_ttl();
  if v_now > v_expires_at then
    perform fn_append_task_event(p_task_id, 'access_code_read_denied', v_actor,
      jsonb_build_object('reason', 'reveal_grant_expired', 'arrived_at', v_arrived_at,
                         'expires_at', v_expires_at, 'at_riyadh', v_now_riyadh));
    insert into audit_log (actor_id, "table", row_id, reason, after)
      values (v_actor, 'properties', v_task.property_id, 'access_code_read_denied: reveal grant expired',
              jsonb_build_object('task_id', p_task_id, 'arrived_at', v_arrived_at, 'expires_at', v_expires_at));
    raise exception 'access code for task % cannot be read: the reveal grant from the "arrived" event at % expired at % (Asia/Riyadh)',
      p_task_id,
      to_char(v_arrived_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD HH24:MI'),
      to_char(v_expires_at at time zone 'Asia/Riyadh', 'YYYY-MM-DD HH24:MI')
      using errcode = '22023';
  end if;

  select access_secret_encrypted into v_secret from properties where id = v_task.property_id;

  perform fn_append_task_event(p_task_id, 'access_code_read', v_actor,
    jsonb_build_object('arrived_at', v_arrived_at, 'at_riyadh', v_now_riyadh, 'window_riyadh', v_window_riyadh));
  insert into audit_log (actor_id, "table", row_id, reason, after)
    values (v_actor, 'properties', v_task.property_id, 'access_code_read',
            jsonb_build_object('task_id', p_task_id, 'at_riyadh', v_now_riyadh));

  return v_secret;
end;
$$;

-- ⚠️ هذا التعليق هو ما يقرأه `\df+` ومولّدات التوثيق — لا رأس الملف. فزعمه
-- يجب أن يطابق ⟨rev-07⟩ أعلاه حرفاً بحرف: الناجح وحده يُسجَّل.
comment on function fn_reveal_access_code(uuid) is
  'المسار الوحيد لقراءة properties.access_secret_encrypted: العامل المُسنَد (أو العمليات) ومهمة en_route/in_progress والزمن الحالي داخل النافذة وحدث «وصلت» ضمن المهلة العليا — والكشف الناجح وحده يُسجَّل في task_events وaudit_log؛ أمّا المحاولة المرفوضة فيمحو سجلّها إرجاعُ المعاملة عند raise، وتسجيلها مسؤولية طبقة التطبيق ⟨rev-07⟩.';

-- ── السحب من PUBLIC ⟨rev-08⟩ ──────────────────────────────────────────────
-- PostgreSQL يمنح EXECUTE لـ PUBLIC تلقائياً على كل دالة جديدة. بلا هذا
-- السطر كان المنح لـ `foumn_app` بلا أثر عملي: أي دور متصل بالقاعدة —
-- `anon` و`authenticated` عند Supabase من ضمنهم — يستطيع نداء دالة
-- SECURITY DEFINER تكشف كود باب عقار حقيقي، وتنفيذها بصلاحيات المالك يعني
-- أن بوابات الدالة نفسها هي الحاجز الوحيد. السحب **قبل** المنح هو ما يجعل
-- المنح ذا معنى.
--
-- idempotent: `revoke` من صلاحية غير قائمة لا تخطئ، و`create or replace`
-- لا يُعيد ضبط صلاحيات دالة قائمة — فإعادة تطبيق الملف لا تُعيد فتح الباب.
revoke execute on function fn_reveal_access_code(uuid) from public;

-- المنح: مشروطة بوجود الدور حتى يبقى الملف قابلاً للتطبيق على قاعدة اختبار
-- بلا `foumn_app` (نفس نمط 011)، ويبقى تطبيقه مراراً بلا أثر.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'foumn_app') then
    raise notice '[021] الدور foumn_app غير موجود — تخطّي المنح (متوقّع في بيئة اختبار).';
    return;
  end if;
  grant execute on function fn_reveal_access_code(uuid) to foumn_app;
end
$$;
