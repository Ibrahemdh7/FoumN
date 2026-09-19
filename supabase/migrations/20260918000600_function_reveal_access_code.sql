-- مولَّد تلقائياً من packages/db/sql/021_function_reveal_access_code.sql
-- لا تحرّر هذا الملف — حرّر المصدر ثم: npm run supabase:migrations --workspace=@foumn/db

-- 021_function_reveal_access_code.sql
-- fn_reveal_access_code(): the ONLY sanctioned read path for
-- properties.access_secret_encrypted. Spec ("الأمان والامتثال"):
--   "كود الدخول: يُشفَّر تطبيقياً بمفتاح خارج قاعدة البيانات، ويُقرأ عبر
--    دالة SECURITY DEFINER تشترط حدث «وصلت» داخل النافذة، وتسجّل القراءة."
--
-- The database never holds the encryption key — it stores ciphertext and
-- hands it back only when:
--   1. the caller is the assigned worker (or ops) for this task,
--   2. a task_events row of type 'arrived' exists for this task,
--   3. that 'arrived' event happened within [window_start, window_end],
-- and every call — successful or not — is logged to BOTH task_events (an
-- 'access_code_read' event) and audit_log, so repeated/timing-suspicious
-- reads are visible to ops.
create or replace function fn_reveal_access_code(p_task_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task turnover_tasks;
  v_property properties;
  v_arrived_at timestamptz;
  v_secret text;
begin
  if current_app_role() not in ('worker', 'ops') then
    raise exception 'fn_reveal_access_code is for worker/ops only' using errcode = '42501';
  end if;

  select * into v_task from turnover_tasks where id = p_task_id;
  if not found then
    raise exception 'task % not found', p_task_id using errcode = 'P0002';
  end if;
  if current_app_role() = 'worker' and v_task.assigned_worker_id <> current_app_org() then
    raise exception 'task % is not assigned to this worker', p_task_id using errcode = '42501';
  end if;

  select at into v_arrived_at
  from task_events
  where task_id = p_task_id and type = 'arrived'
  order by at desc
  limit 1;

  if v_arrived_at is null then
    perform fn_append_task_event(p_task_id, 'access_code_read_denied', current_app_user(), jsonb_build_object('reason', 'no_arrived_event'));
    insert into audit_log (actor_id, "table", row_id, reason, after)
      values (coalesce(current_app_user(), 'unknown'), 'properties', v_task.property_id, 'access_code_read_denied: no arrived event', jsonb_build_object('task_id', p_task_id));
    raise exception 'access code for task % cannot be read before an "arrived" event is recorded', p_task_id
      using errcode = '22023';
  end if;

  if v_arrived_at < v_task.window_start or v_arrived_at > v_task.window_end then
    perform fn_append_task_event(p_task_id, 'access_code_read_denied', current_app_user(), jsonb_build_object('reason', 'outside_window', 'arrived_at', v_arrived_at));
    insert into audit_log (actor_id, "table", row_id, reason, after)
      values (coalesce(current_app_user(), 'unknown'), 'properties', v_task.property_id, 'access_code_read_denied: outside window', jsonb_build_object('task_id', p_task_id, 'arrived_at', v_arrived_at));
    raise exception 'access code for task % cannot be read: "arrived" event at % is outside the task window [%, %]',
      p_task_id, v_arrived_at, v_task.window_start, v_task.window_end
      using errcode = '22023';
  end if;

  select access_secret_encrypted into v_secret from properties where id = v_task.property_id;

  perform fn_append_task_event(p_task_id, 'access_code_read', current_app_user(), jsonb_build_object('arrived_at', v_arrived_at));
  insert into audit_log (actor_id, "table", row_id, reason, after)
    values (coalesce(current_app_user(), 'unknown'), 'properties', v_task.property_id, 'access_code_read', jsonb_build_object('task_id', p_task_id));

  return v_secret;
end;
$$;

grant execute on function fn_reveal_access_code(uuid) to foumn_app;
