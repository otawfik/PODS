-- =============================================================================
-- Weekly plans
--
-- A host can have a plan repeat every week. When one ends, next week's is
-- posted with the same details and only the host in it, and the pod hears
-- about it like any new plan. It stops when the host turns it off, deletes
-- the plan or leaves the pod, or when nobody else joined three weeks running,
-- so groups that fizzled out don't keep filling the app.
--
-- repeat_time_zone is null for a plan that doesn't repeat. It holds the host's
-- zone because "every Thursday at 7" has to stay at 7 when the clocks change.
-- =============================================================================

alter table public.activities
  add column repeat_time_zone   text check (length(repeat_time_zone) <= 64),
  add column repeat_quiet_weeks smallint not null default 0;

-- The same weekday and local time, the first one after p_after.
create function public._next_weekly_start(p_start timestamptz, p_zone text, p_after timestamptz)
returns timestamptz
language plpgsql stable set search_path = ''
as $$
declare
  v_local timestamp := p_start at time zone p_zone;
begin
  loop
    v_local := v_local + interval '7 days';
    exit when (v_local at time zone p_zone) > p_after;
  end loop;
  return v_local at time zone p_zone;
end;
$$;

create function public.post_next_weekly_activity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_quiet smallint := case when new.current_participants > 1 then 0
                           else new.repeat_quiet_weeks + 1 end;
  v_start timestamptz;
begin
  if v_quiet >= 3 or not exists (
    select 1 from public.pods p where p.id = new.pod_id and new.host_id = any (p.members)
  ) then
    return null;
  end if;

  v_start := public._next_weekly_start(new.start_time, new.repeat_time_zone, now());
  insert into public.activities (
    pod_id, host_id, host_name, title, category, tags, start_time, expires_at,
    max_participants, current_participants, participants, visibility, university,
    auto_approve, location_name, location_address, location_lat, location_lng,
    repeat_time_zone, repeat_quiet_weeks
  ) values (
    new.pod_id, new.host_id, new.host_name, new.title, new.category, new.tags,
    v_start, v_start + (new.expires_at - new.start_time),
    new.max_participants, 1, array[new.host_id], new.visibility, new.university,
    new.auto_approve, new.location_name, new.location_address, new.location_lat, new.location_lng,
    new.repeat_time_zone, v_quiet
  );
  return null;
exception when others then
  -- The plan must still end if the next one can't be posted.
  raise warning 'post_next_weekly_activity failed: %', sqlerrm;
  return null;
end;
$$;

create trigger activities_post_next_week
  after update of status on public.activities
  for each row
  when (old.status = 'active' and new.status = 'expired' and new.repeat_time_zone is not null)
  execute function public.post_next_weekly_activity();

-- The host turns repeating on (with their time zone) or off (null).
create function public.set_activity_repeat(p_activity_id uuid, p_time_zone text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.require_user();
  v_activity public.activities%rowtype;
begin
  select * into v_activity from public.activities where id = p_activity_id for update;
  if not found or v_activity.host_id <> v_uid then
    raise exception 'Only the host can change this';
  end if;
  if v_activity.status <> 'active' or v_activity.expires_at < now() then
    raise exception 'This activity is over';
  end if;
  if p_time_zone is not null and not exists (
    select 1 from pg_catalog.pg_timezone_names where name = p_time_zone
  ) then
    raise exception 'Unknown time zone';
  end if;
  update public.activities
     set repeat_time_zone = p_time_zone, repeat_quiet_weeks = 0
   where id = p_activity_id;
end;
$$;

revoke execute on function public._next_weekly_start(timestamptz, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.post_next_weekly_activity() from public, anon, authenticated;
revoke execute on function public.set_activity_repeat(uuid, text) from public, anon;
grant  execute on function public.set_activity_repeat(uuid, text) to authenticated;

notify pgrst, 'reload schema';
