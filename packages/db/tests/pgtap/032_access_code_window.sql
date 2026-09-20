-- pgTAP: نافذة كشف كود دخول العقار — fn_reveal_access_code().
--
-- هذا الملف يحرس **كود باب عقار حقيقي**. مواصفة 0003 (access-security،
-- «An access code is revealed only while the task is actually live»):
--
--   "SHALL reveal a unit's access code only while the requesting worker's
--    assigned task is `en_route` or `in_progress`, only when the current
--    time falls inside that task's window, and SHALL stop revealing it as
--    soon as the task reaches `completed`, `verified`, `billed`, or
--    `cancelled`, or the window closes — whichever happens first."
--
-- الثغرتان اللتان يفشل عليهما هذا الملف قبل إصلاح sql/021 (بالمعرّفات
-- الأصلية في design.md):
--
--   ⟨rev-02⟩ 021:53 — الشرط يقارن **زمن حدث `arrived`** بالنافذة لا الزمن
--     الحالي، ولا يفحص حالة المهمة إطلاقاً. فالعامل المُسنَد يقرأ كود الباب
--     إلى الأبد بعد انتهاء المهمة: التأكيدات 5 و6 و7 تمرّ اليوم **مُظهِرةً
--     الكود** بدل أن ترمي.
--   ⟨rev-05⟩ 021:35 — فحص الملكية `v_task.assigned_worker_id <> current_app_org()`
--     يعطي NULL لا false حين تكون هوية المؤسسة فارغة، و`if NULL` = false،
--     فيسقط الفحص **مفتوحاً**. والأسوأ: `current_app_role() not in
--     ('worker','ops')` نفسه يعطي NULL حين لا دور أصلاً ⇒ جلسة بلا أي هوية
--     تصل إلى الكود. التأكيدات 9 و10 و11 تمرّ اليوم **مُظهِرةً الكود**.
--   ⟨rev-06⟩ 021:19 — `search_path = public` بلا `pg_temp` على دالة
--     SECURITY DEFINER. التأكيد 14.
--
-- يُشغَّل بدور `foumn_app` (لا المالك — المالك معفى من RLS فتمرّ تأكيدات
-- العزل فراغياً) ويحتاج 000_helpers.sql مُحمَّلاً مسبقاً بدور يملك CREATE.
--
-- ⚠️ التأكيدات المرفوضة لا تفحص سجلّ الرفض: `raise exception` يُرجِع
-- المعاملة (وداخل throws_like: نقطة الحفظ) فيمحو صفوف audit_log الخاصة
-- بالرفض معها. تسجيل **الكشف الناجح** هو ما يُفحص هنا (التأكيدات 2–4)،
-- وقيد تسجيل الرفض موثّق في تقرير المهمة.
begin;
select plan(14);

select test_as_ops();

insert into organizations (id, name) values
  ('32000000-0000-0000-0000-000000000001', 'Org AC');

insert into partners (id, type, name) values
  ('32000000-0000-0000-0000-0000000000a1', 'network', 'Partner AC');

insert into workers (id, partner_id, phone, lang, display_name) values
  ('32000000-0000-0000-0000-0000000000b1', '32000000-0000-0000-0000-0000000000a1', '+966500000301', 'ar', 'Assigned Worker'),
  ('32000000-0000-0000-0000-0000000000b2', '32000000-0000-0000-0000-0000000000a1', '+966500000302', 'ar', 'Other Worker');

insert into properties (id, org_id, label, unit_type, access_mode, primary_partner_id, access_secret_encrypted) values
  ('32000000-0000-0000-0000-000000000011', '32000000-0000-0000-0000-000000000001', 'Prop AC', 'studio', 'lockbox',
   '32000000-0000-0000-0000-0000000000a1', 'enc:door-032');

-- أربع مهام لنفس العقار ونفس العامل المُسنَد — يختلفن في الحالة والنافذة وحدهما،
-- فكل تأكيد رفض أدناه يعزل بُعداً واحداً بالضبط.
insert into turnover_tasks (id, property_id, kind, window_start, window_end, slack_minutes, status, partner_id, assigned_worker_id) values
  -- T1 «حيّة»: en_route، الزمن الحالي داخل النافذة، وصول قبل 5 دقائق.
  ('32000000-0000-0000-0000-000000000021', '32000000-0000-0000-0000-000000000011', 'turnover',
   now() - interval '30 minutes', now() + interval '3 hours', 60, 'en_route',
   '32000000-0000-0000-0000-0000000000a1', '32000000-0000-0000-0000-0000000000b1'),
  -- T2 «منتهية»: completed، والنافذة ما زالت مفتوحة والوصول مسجّل داخلها —
  -- فالحالة وحدها هي ما يجب أن يمنع الكشف.
  ('32000000-0000-0000-0000-000000000022', '32000000-0000-0000-0000-000000000011', 'turnover',
   now() - interval '30 minutes', now() + interval '3 hours', 60, 'completed',
   '32000000-0000-0000-0000-0000000000a1', '32000000-0000-0000-0000-0000000000b1'),
  -- T3 «وصول قديم»: en_route والزمن الحالي داخل نافذة مدتها 20 ساعة، لكن حدث
  -- الوصول قبل 9 ساعات — فالمهلة العليا وحدها هي ما يجب أن يمنع الكشف.
  ('32000000-0000-0000-0000-000000000023', '32000000-0000-0000-0000-000000000011', 'turnover',
   now() - interval '10 hours', now() + interval '10 hours', 60, 'en_route',
   '32000000-0000-0000-0000-0000000000a1', '32000000-0000-0000-0000-0000000000b1'),
  -- T4 «نافذة أُغلقت»: in_progress (حالة حيّة)، والوصول قبل ساعتين (داخل
  -- المهلة العليا وداخل النافذة) — فانقضاء النافذة وحده هو ما يجب أن يمنع.
  ('32000000-0000-0000-0000-000000000024', '32000000-0000-0000-0000-000000000011', 'turnover',
   now() - interval '5 hours', now() - interval '1 hour', 60, 'in_progress',
   '32000000-0000-0000-0000-0000000000a1', '32000000-0000-0000-0000-0000000000b1');

-- أحداث «وصلت» تُدخَل بدور العمليات بزمن صريح (سياسة task_events_ops_all).
-- كلها **داخل** نافذة مهمتها، فالشيفرة الحالية تعتبرها جميعاً مؤهِّلة للكشف —
-- وهذا بالضبط ما تكشفه التأكيدات 5–7.
insert into task_events (task_id, type, actor_id, at) values
  ('32000000-0000-0000-0000-000000000021', 'arrived', 'w-live', now() - interval '5 minutes'),
  ('32000000-0000-0000-0000-000000000022', 'arrived', 'w-live', now() - interval '20 minutes'),
  ('32000000-0000-0000-0000-000000000023', 'arrived', 'w-live', now() - interval '9 hours'),
  ('32000000-0000-0000-0000-000000000024', 'arrived', 'w-live', now() - interval '2 hours');

-- ── المسار المشروع الوحيد، وتسجيله ──────────────────────────────────────
-- سيناريو المواصفة: "an assigned `worker` whose task is `en_route` requests
-- the code at 11:15 Asia/Riyadh for a task whose window runs 11:00–14:00".
select test_as('worker', 'w-live', '32000000-0000-0000-0000-0000000000b1');
select is(
  (select fn_reveal_access_code('32000000-0000-0000-0000-000000000021')),
  'enc:door-032',
  'العامل المُسنَد يكشف الكود: مهمة en_route، الزمن الحالي داخل النافذة، ووصول حديث'
);

select test_as_ops();
select is(
  (select count(*) from task_events
    where task_id = '32000000-0000-0000-0000-000000000021' and type = 'access_code_read')::int,
  1,
  'كل كشف ناجح يُسجَّل حدثاً واحداً من نوع access_code_read على المهمة'
);
select is(
  (select actor_id from task_events
    where task_id = '32000000-0000-0000-0000-000000000021' and type = 'access_code_read'),
  'w-live',
  'الكشف يُسجَّل بهوية العامل الطالب نفسه لا بهوية مجهولة'
);
select is(
  (select count(*) from audit_log
    where row_id = '32000000-0000-0000-0000-000000000011' and reason = 'access_code_read')::int,
  1,
  'كل كشف ناجح يُسجَّل أيضاً في audit_log على صفّ العقار صاحب الكود'
);

-- ── ⟨rev-02⟩ حالة المهمة · المهلة العليا · الزمن الحالي مقابل النافذة ───
select test_as('worker', 'w-live', '32000000-0000-0000-0000-0000000000b1');

-- سيناريو المواصفة: "a `worker` whose task reached `completed` ... requests
-- that unit's access code on 8 March ⇒ no code is returned".
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000022') $$,
  '%expected en_route or in_progress%',
  'مهمة بلغت completed لا تكشف الكود ولو بقيت النافذة مفتوحة وحدث الوصول مسجّلاً'
);

select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000023') $$,
  '%reveal grant%expired%',
  'حدث وصول قديم لا يُبقي الكود مقروءاً إلى الأبد — المهلة العليا تُغلقه ولو بقيت النافذة مفتوحة'
);

-- سيناريو المواصفة: "a worker's task window ended at 14:00 Asia/Riyadh, the
-- task is still `in_progress`, and the worker requests the code at 14:40 ⇒
-- no code is returned, because the decision compares the current time
-- against the window, not the time of any earlier action".
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000024') $$,
  '%current time%is outside the task window%',
  'بعد انقضاء النافذة لا كشف — القرار يقارن الزمن الحالي بالنافذة لا زمن حدث الوصول'
);

-- ── ⟨rev-05⟩ الملكية والهوية تفشل **مغلقة** ────────────────────────────
select test_as('worker', 'w-other', '32000000-0000-0000-0000-0000000000b2');
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000021') $$,
  '%not assigned to this worker%',
  'عامل غير مُسنَد للمهمة يُرفض ولو كانت المهمة حيّة والوصول مسجّلاً'
);

-- هوية مؤسسة فارغة: `assigned_worker_id <> NULL` تعطي NULL لا false ⇒ الفحص
-- يسقط مفتوحاً اليوم. المطلوب: رفض صريح في مقدّمة الدالة، لا استنتاج.
select test_as('worker', 'w-live', null::text);
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000021') $$,
  '%no worker identity established%',
  'دور عامل بهوية مؤسسة فارغة يُرفض فوراً — لا يُستنتَج أنه «عامل آخر» فيمرّ'
);

-- بلا أي دور: `NULL not in ('worker','ops')` تعطي NULL، و`if NULL` = false.
select test_as('', '', '');
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000021') $$,
  '%no role established%',
  'جلسة بلا أي دور مضبوط تُرفض — فحص الدور نفسه لا يجوز أن يسقط على NULL'
);

-- بلا هوية مستخدم: الكشف يجب أن يُسجَّل «بهوية العامل»، فبلا هوية لا كشف.
select test_as('worker', '', '32000000-0000-0000-0000-0000000000b1');
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000021') $$,
  '%no user identity established%',
  'كشف لا يمكن نسبته إلى مستخدم بعينه يُرفض — لا صفّ تدقيق بهوية «unknown»'
);

-- العمليات تخضع للبوابات نفسها: لا باب خلفي دائم إلى كود الباب.
select test_as('ops', 'ops-1', '');
select throws_like(
  $$ select fn_reveal_access_code('32000000-0000-0000-0000-000000000022') $$,
  '%expected en_route or in_progress%',
  'دور العمليات يخضع لبوابة الحالة نفسها — لا استثناء يُعيد فتح الكشف الدائم'
);

-- ولا محاولة مرفوضة واحدة تسرّبت كشفاً.
select test_as_ops();
select is(
  (select count(*) from task_events
    where task_id in (
      '32000000-0000-0000-0000-000000000022',
      '32000000-0000-0000-0000-000000000023',
      '32000000-0000-0000-0000-000000000024'
    )
    and type = 'access_code_read')::int,
  0,
  'لا مهمة من المهام المرفوضة سجّلت حدث كشف — أي أن أياً منها لم تُرجِع الكود'
);

-- ── ⟨rev-06⟩ search_path على دالة SECURITY DEFINER ─────────────────────
-- بلا pg_temp، مستدعٍ يزرع دالة/جدولاً باسم مطابق في مخططه المؤقّت فتُحَلّ
-- باسمه داخل دالة تعمل بصلاحيات المالك.
select ok(
  exists (
    select 1
    from pg_proc p, unnest(coalesce(p.proconfig, '{}'::text[])) as cfg
    where p.proname = 'fn_reveal_access_code'
      and p.pronamespace = 'public'::regnamespace
      and cfg like 'search_path=%'
      and cfg like '%pg_temp%'
  ),
  'fn_reveal_access_code تثبّت search_path على public, pg_temp — فلا يُحَلّ كائن زرعه المستدعي'
);

select * from finish();
rollback;
