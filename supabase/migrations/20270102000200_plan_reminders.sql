-- =============================================================================
-- Plan reminders
--
-- Someone who joined on Monday got no word on Thursday. Now, about an hour
-- before a plan starts, the people going get one push and the host another.
--
-- A plan posted less than two hours before it starts gets none: everyone has
-- only just seen it. If the job was down for the whole window, the reminder
-- is skipped, because "in about an hour" would be wrong.
-- =============================================================================

-- One row per plan that has been reminded, so it happens once.
create table public.plan_reminders (
  activity_id  uuid primary key references public.activities (id) on delete cascade,
  sent_at      timestamptz not null default now()
);
alter table public.plan_reminders enable row level security;
revoke all on public.plan_reminders from anon, authenticated;

alter table public.notification_outbox
  drop constraint notification_outbox_type_check;
alter table public.notification_outbox
  add constraint notification_outbox_type_check check (type in (
    'join_request', 'participant_joined', 'request_approved',
    'request_declined', 'new_activity', 'chat_message', 'report_filed',
    'plan_reminder'));

create function public.send_plan_reminders()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_plan record;
  v_going uuid[];
  v_count integer := 0;
begin
  for v_plan in
    with due as (
      insert into public.plan_reminders (activity_id)
      select a.id from public.activities a
       where a.status = 'active'
         and a.start_time >  now() + interval '40 minutes'
         and a.start_time <= now() + interval '60 minutes'
         and a.created_at <  a.start_time - interval '2 hours'
      on conflict do nothing
      returning activity_id
    )
    select a.id, a.pod_id, a.title, a.host_id, a.participants
      from public.activities a join due on due.activity_id = a.id
  loop
    v_going := array_remove(v_plan.participants, v_plan.host_id);
    perform public._enqueue_notification(
      'plan_reminder', v_plan.id, v_plan.pod_id, null, v_going,
      jsonb_build_object('activityTitle', v_plan.title));
    perform public._enqueue_notification(
      'plan_reminder', v_plan.id, v_plan.pod_id, null, array[v_plan.host_id],
      jsonb_build_object('activityTitle', v_plan.title, 'going', cardinality(v_going)));
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.send_plan_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('pods-plan-reminders', '*/5 * * * *', 'select public.send_plan_reminders()');
  else
    raise notice 'pg_cron not available: skipping schedule for send_plan_reminders()';
  end if;
end;
$$;
