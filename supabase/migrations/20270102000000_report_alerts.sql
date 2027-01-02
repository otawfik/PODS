-- =============================================================================
-- Report alerts
--
-- The terms say reports are reviewed within 24 hours, but nobody was told that
-- one had arrived. Now each new report queues one push for the moderators.
-- It says what kind of thing was reported and why. Names and the reported
-- words stay out of it, because a push shows on a lock screen. One person's
-- reports send at most 5 alerts an hour.
--
-- Moderators are added by hand:
--   insert into public.moderators (profile_id)
--   select id from auth.users where email = '...';
--
-- To read and close reports, in the Supabase SQL editor:
--   select * from public.reports where status = 'open' order by created_at;
--   update public.reports set status = 'resolved' where id = '...';
-- =============================================================================

create table public.moderators (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,
  added_at    timestamptz not null default now()
);

-- No policies: being a moderator gives no extra access in the app.
alter table public.moderators enable row level security;
revoke all on public.moderators from anon, authenticated;
grant select, insert, delete on public.moderators to service_role;

alter table public.notification_outbox
  drop constraint notification_outbox_type_check;
alter table public.notification_outbox
  add constraint notification_outbox_type_check check (type in (
    'join_request', 'participant_joined', 'request_approved',
    'request_declined', 'new_activity', 'chat_message', 'report_filed'));

create function public.enqueue_report_alert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_all uuid[] := array(select m.profile_id from public.moderators m);
  v_to uuid[];
begin
  -- So one person can't flood the moderators' phones. The report is saved.
  if (select count(*) from public.reports r
       where r.reporter_id = new.reporter_id
         and r.created_at > now() - interval '1 hour') > 5 then
    return null;
  end if;

  -- Someone who is reported isn't told, unless nobody else would be.
  v_to := array(select m from unnest(v_all) as m where m is distinct from new.reported_user_id);
  if cardinality(v_to) = 0 then
    v_to := v_all;
  end if;
  perform public._enqueue_notification(
    'report_filed', null, null, null, v_to,
    jsonb_build_object('targetType', new.target_type, 'reason', new.reason));
  return null;
exception when others then
  -- A report must be saved even if the alert can't be.
  raise warning 'report alert failed: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.enqueue_report_alert() from public, anon, authenticated;

create trigger reports_alert
  after insert on public.reports
  for each row execute function public.enqueue_report_alert();
