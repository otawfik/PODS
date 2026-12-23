-- =============================================================================
-- Activity chats: lock at expiry, delete 24 hours later
--
-- Until now an activity's messages were deleted the moment it expired. Now:
--   * at expires_at the chat locks: participants can read it, nobody can send;
--   * 24 hours later a pg_cron job deletes its messages.
-- The app hides the chat from the Messages list at the same 24 hour mark
-- (src/utils/chatExpiry.ts), so a slightly late job is never visible.
-- =============================================================================

-- Same as before, minus the message delete.
create or replace function public.expire_activity_if_needed(p_activity_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.require_user();
  v_status text;
begin
  if not public.can_view_activity(p_activity_id) then
    return null;
  end if;
  update public.activities
     set status = 'expired'
   where id = p_activity_id and status = 'active' and expires_at < now();
  select status into v_status from public.activities where id = p_activity_id;
  return v_status;
end;
$$;

create or replace function public.expire_due_activities()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.activities
     set status = 'expired'
   where status = 'active' and expires_at < now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Deletes the messages of activities that expired over 24 hours ago.
create function public.purge_expired_chats()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.messages m
   using public.activities a
   where m.activity_id = a.id
     and a.expires_at < now() - interval '24 hours';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.purge_expired_chats() from public, anon, authenticated;

-- Sending now also requires that the activity has not expired. Before, only
-- the app enforced the lock.
create function public.is_activity_chat_open(p_activity_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.activities
     where id = p_activity_id
       and (select auth.uid()) = any (participants)
       and status = 'active'
       and expires_at > now()
  );
$$;

revoke execute on function public.is_activity_chat_open(uuid) from public, anon;
grant execute on function public.is_activity_chat_open(uuid) to authenticated;

drop policy "messages: send if in the room" on public.messages;
create policy "messages: send if in the room"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (activity_id is not null and public.is_activity_chat_open(activity_id))
      or (pod_id is not null and public.is_pod_member(pod_id))
    )
  );

-- pg_cron ships with Supabase; plain Postgres (local tests) skips the schedule.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'pods-purge-expired-chats',
      '*/5 * * * *',
      'select public.purge_expired_chats()'
    );
  else
    raise notice 'pg_cron not available: skipping schedule for purge_expired_chats()';
  end if;
end;
$$;
