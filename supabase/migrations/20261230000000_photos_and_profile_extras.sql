-- =============================================================================
-- Profile photos, pod banners and more profile fields
--
-- Photos never come straight from a phone. The `photos` Edge Function checks
-- each one, stores it, and only then points the profile or pod at it:
--
--   begin_photo_upload()   who, what for, under the daily limit?  -> check id
--   refuse_photo_upload()  the check said no; nothing is stored
--   finish_photo_upload()  the file is stored; use it
--
-- profiles.profile_photo and pods.banner_photo hold the object's path
-- ("<owner id>/<uuid>.jpg"), not a URL, and clients can't write them.
-- Storage has no client policies at all, so only the service role uploads.
--
-- Whenever a path stops being used (replaced, removed, pod or account
-- deleted, or cleared by an admin in the SQL editor), a trigger puts it in
-- photo_removals and the `photos` function deletes the file, once no open
-- report needs it.
--
-- To take a photo down by hand:
--   update public.profiles set profile_photo = null where id = '...';
--   update public.pods set banner_photo = null where id = '...';
--
-- This also narrows what pod admins may update directly. The policy checks
-- who they are, but the grant covered every column, so a modified client
-- could have rewritten the member list or the invite code.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 524288, '{image/jpeg}'),
  ('banners', 'banners', true, 1048576, '{image/jpeg}')
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------

-- The app never wrote this column before; anything in it is not a path of ours.
update public.profiles set profile_photo = null where profile_photo is not null;

alter table public.profiles
  add column avatar_color text check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column cover_color text check (cover_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column class_year smallint check (class_year between 2000 and 2100),
  add column pronouns text check (length(pronouns) <= 30),
  add constraint profiles_photo_path check (
    profile_photo ~ ('^' || id::text || '/[0-9a-f-]{36}[.]jpg$')
  );

alter table public.pods
  add column banner_pattern text not null default 'plain'
    check (banner_pattern in ('plain', 'doodles', 'dots', 'stripes')),
  add column banner_photo text,
  add constraint pods_banner_path check (
    banner_photo ~ ('^' || id::text || '/[0-9a-f-]{36}[.]jpg$')
  );

revoke update (profile_photo) on public.profiles from authenticated;
grant select (avatar_color, cover_color, class_year, pronouns) on public.profiles to authenticated;
grant update (avatar_color, cover_color, class_year, pronouns) on public.profiles to authenticated;

revoke update on public.pods from anon, authenticated;
grant update (name, description, category, banner_color, banner_pattern)
  on public.pods to authenticated;

-- Pronouns are free text, so they get the word filter too.
create or replace function public._filter_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if public.find_blocked_term(new.display_name, true) is not null then
      new.display_name := 'Member';
    end if;
    return new;
  end if;
  -- Only check what changed, so older text can't block an unrelated edit.
  if new.display_name is distinct from old.display_name then
    perform public._assert_clean(new.display_name, 'name', true);
  end if;
  if new.bio is distinct from old.bio then
    perform public._assert_clean(new.bio, 'bio', true);
  end if;
  if new.major is distinct from old.major then
    perform public._assert_clean(new.major, 'major', true);
  end if;
  if new.pronouns is distinct from old.pronouns then
    perform public._assert_clean(new.pronouns, 'pronouns field', true);
  end if;
  if new.interests is distinct from old.interests then
    perform public._assert_clean(array_to_string(new.interests, ' '), 'interest', true);
  end if;
  return new;
end;
$$;

drop trigger profiles_content_filter on public.profiles;
create trigger profiles_content_filter
  before insert or update of display_name, bio, major, interests, pronouns on public.profiles
  for each row execute function public._filter_profiles();

-- ---------------------------------------------------------------------------
-- Uploads
-- ---------------------------------------------------------------------------

-- One row per attempt: the daily limit, and a record of what was refused.
-- The picture itself is never kept here.
create table public.photo_checks (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('avatar', 'banner')),
  pod_id      uuid references public.pods (id) on delete cascade,
  outcome     text not null default 'pending'
              check (outcome in ('pending', 'allowed', 'refused')),
  reason      text,
  created_at  timestamptz not null default now()
);
create index photo_checks_recent on public.photo_checks (profile_id, created_at);
create index photo_checks_pod on public.photo_checks (pod_id);
alter table public.photo_checks enable row level security;
revoke all on public.photo_checks from anon, authenticated;

create function public._assert_pod_admin(p_user_id uuid, p_pod_id uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.pods where id = p_pod_id and p_user_id = any (admins)
  ) then
    raise exception 'Only pod admins can change the banner';
  end if;
end;
$$;

create function public.begin_photo_upload(p_user_id uuid, p_kind text, p_pod_id uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_kind = 'banner' then
    perform public._assert_pod_admin(p_user_id, p_pod_id);
  end if;
  -- One at a time per person, so the limit can't be raced.
  perform pg_advisory_xact_lock(hashtextextended('photo:' || p_user_id::text, 0));
  if (select count(*) from public.photo_checks
       where profile_id = p_user_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You’ve added a lot of photos today. Try again tomorrow.';
  end if;
  insert into public.photo_checks (profile_id, kind, pod_id)
  values (p_user_id, p_kind, case when p_kind = 'banner' then p_pod_id end)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.refuse_photo_upload(p_check_id uuid, p_reason text)
returns void
language sql security definer set search_path = ''
as $$
  update public.photo_checks set outcome = 'refused', reason = left(p_reason, 60)
   where id = p_check_id and outcome = 'pending';
$$;

create function public.finish_photo_upload(p_check_id uuid, p_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v public.photo_checks%rowtype;
begin
  update public.photo_checks set outcome = 'allowed'
   where id = p_check_id and outcome = 'pending'
  returning * into v;
  if not found then
    raise exception 'That upload was already used';
  end if;
  if v.kind = 'avatar' then
    update public.profiles set profile_photo = p_path where id = v.profile_id;
  else
    -- They may have stopped being an admin while the photo was checked.
    perform public._assert_pod_admin(v.profile_id, v.pod_id);
    update public.pods set banner_photo = p_path where id = v.pod_id;
  end if;
end;
$$;

create function public.remove_photo(p_kind text, p_pod_id uuid default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.require_user();
begin
  if p_kind = 'avatar' then
    update public.profiles set profile_photo = null where id = v_uid;
  elsif p_kind = 'banner' then
    perform public._assert_pod_admin(v_uid, p_pod_id);
    update public.pods set banner_photo = null where id = p_pod_id;
  else
    raise exception 'Unknown photo';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Deleting files nobody uses any more
-- ---------------------------------------------------------------------------

create table public.photo_removals (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  path       text not null,
  created_at timestamptz not null default now()
);
alter table public.photo_removals enable row level security;
revoke all on public.photo_removals from anon, authenticated;

create function public._queue_avatar_removal()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.photo_removals (bucket, path) values ('avatars', old.profile_photo);
  return null;
end;
$$;

create function public._queue_banner_removal()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.photo_removals (bucket, path) values ('banners', old.banner_photo);
  return null;
end;
$$;

create trigger profiles_photo_changed
  after update of profile_photo on public.profiles for each row
  when (old.profile_photo is not null and old.profile_photo is distinct from new.profile_photo)
  execute function public._queue_avatar_removal();
create trigger profiles_photo_deleted
  after delete on public.profiles for each row
  when (old.profile_photo is not null)
  execute function public._queue_avatar_removal();
create trigger pods_banner_changed
  after update of banner_photo on public.pods for each row
  when (old.banner_photo is not null and old.banner_photo is distinct from new.banner_photo)
  execute function public._queue_banner_removal();
create trigger pods_banner_deleted
  after delete on public.pods for each row
  when (old.banner_photo is not null)
  execute function public._queue_banner_removal();

-- What may be deleted now. A photo in an open report waits until the report is
-- resolved or dismissed, or the person reported could make it disappear.
create function public.next_photo_removals(p_limit integer)
returns setof public.photo_removals
language sql stable security definer set search_path = ''
as $$
  select r.* from public.photo_removals r
   where not exists (
     select 1 from public.reports p
      where p.status in ('open', 'reviewing')
        and r.path in (p.snapshot ->> 'photo', p.snapshot ->> 'bannerPhoto')
   )
   order by r.id
   limit p_limit;
$$;

-- Ask the `photos` Edge Function to empty the queue. Same vault secrets as
-- push delivery; without them (e.g. in local tests) it does nothing.
create function public.kick_photo_removals()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if to_regnamespace('net') is null or to_regnamespace('vault') is null then
    return;
  end if;
  if not exists (select 1 from public.next_photo_removals(1)) then
    return;
  end if;
  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/photos',
    body := '{"action":"sweep"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 10000
  );
exception when others then
  raise warning 'kick_photo_removals failed: %', sqlerrm;
end;
$$;

create function public.kick_photo_removals_trigger()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.kick_photo_removals();
  return null;
end;
$$;

create trigger photo_removals_kick
  after insert on public.photo_removals
  for each statement execute function public.kick_photo_removals_trigger();

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    -- Retry anything the first kick missed.
    perform cron.schedule('pods-photo-removals', '*/10 * * * *',
      $job$select public.kick_photo_removals();$job$);
  else
    raise notice 'pg_cron not available: skipping schedule for kick_photo_removals()';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Existing functions that need to know about photos
-- ---------------------------------------------------------------------------

-- Unchanged except for photo_checks and profile_photo in step 4.
create or replace function public.delete_account_data(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_pod public.pods%rowtype;
  v_members uuid[];
  v_admins uuid[];
  v_pods_deleted uuid[] := '{}';
  v_pods_left integer := 0;
  v_admins_promoted integer := 0;
  v_activities_deleted integer;
  v_activities_left integer;
begin
  if p_user_id is null then
    raise exception 'A user id is required';
  end if;

  -- 1. Activities they host. Chats and queued notifications cascade.
  delete from public.activities where host_id = p_user_id;
  get diagnostics v_activities_deleted = row_count;

  -- 2. Pods. Lock each row so a concurrent join/leave can't interleave.
  for v_pod in
    select * from public.pods
     where p_user_id = any (members) or p_user_id = any (admins)
     order by id
     for update
  loop
    v_members := array_remove(v_pod.members, p_user_id);
    v_admins := array_remove(v_pod.admins, p_user_id);

    if cardinality(v_members) = 0 then
      delete from public.pods where id = v_pod.id;
      v_pods_deleted := array_append(v_pods_deleted, v_pod.id);
      continue;
    end if;

    -- Admins who are no longer members don't count.
    v_admins := array(select a from unnest(v_admins) as a where a = any (v_members));
    if cardinality(v_admins) = 0 then
      -- Handoff: the longest-standing remaining member (see header).
      v_admins := array[v_members[1]];
      v_admins_promoted := v_admins_promoted + 1;
    end if;

    update public.pods
       set members = v_members,
           admins = v_admins,
           member_count = cardinality(v_members)
     where id = v_pod.id;
    v_pods_left := v_pods_left + 1;
  end loop;

  -- Same bookkeeping as delete_pod(); also empties the user's own list while
  -- their profile still exists.
  update public.profiles
     set pods_joined = array(
       select p from unnest(pods_joined) as p where not (p = any (v_pods_deleted))
     )
   where pods_joined && v_pods_deleted;
  update public.profiles set pods_joined = '{}'
   where id = p_user_id and cardinality(pods_joined) > 0;

  -- 3. Other people's activities (the pod deletes above removed some).
  update public.activities
     set participants = array_remove(participants, p_user_id),
         pending_requests = array_remove(pending_requests, p_user_id),
         current_participants = cardinality(array_remove(participants, p_user_id))
   where p_user_id = any (participants) or p_user_id = any (pending_requests);
  get diagnostics v_activities_left = row_count;

  -- 4. Rows that would cascade with the profile anyway; deleted now so the
  --    account is already empty if the auth delete has to be retried.
  delete from public.messages where sender_id = p_user_id;
  delete from public.push_tokens where profile_id = p_user_id;
  delete from public.pod_recommendations where profile_id = p_user_id;
  delete from public.photo_checks where profile_id = p_user_id;
  -- Queues the file for deletion (profiles_photo_removed).
  update public.profiles set profile_photo = null
   where id = p_user_id and profile_photo is not null;

  -- 5. Queued notifications, last: step 3 fires the activities trigger, which
  --    queues a "request declined" push addressed to the departing user.
  delete from public.notification_outbox
   where actor_id = p_user_id
      or (p_user_id = any (recipient_ids)
          and cardinality(array_remove(recipient_ids, p_user_id)) = 0);
  update public.notification_outbox
     set recipient_ids = array_remove(recipient_ids, p_user_id)
   where p_user_id = any (recipient_ids);

  return jsonb_build_object(
    'pods_left', v_pods_left,
    'pods_deleted', cardinality(v_pods_deleted),
    'admins_promoted', v_admins_promoted,
    'activities_deleted', v_activities_deleted,
    'activities_left', v_activities_left
  );
end;
$$;

-- Unchanged except for the photo paths (and pronouns) in the snapshots.
create or replace function public.report_content(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.require_user();
  v_details text := trim(coalesce(p_details, ''));
  v_reported uuid;
  v_snapshot jsonb;
  v_id uuid;
begin
  if p_target_type is null
     or p_target_type not in ('user', 'pod', 'activity', 'message') then
    raise exception 'Unknown report type';
  end if;
  if p_reason is null or p_reason not in (
    'harassment', 'hate', 'sexual', 'violence', 'self_harm',
    'spam', 'impersonation', 'other') then
    raise exception 'Choose a reason for the report';
  end if;
  if length(v_details) > 1000 then
    raise exception 'Details must be 1000 characters or fewer';
  end if;

  if p_target_type = 'user' then
    select p.id, jsonb_build_object('displayName', p.display_name, 'bio', p.bio)
           || jsonb_strip_nulls(jsonb_build_object('pronouns', p.pronouns, 'photo', p.profile_photo))
      into v_reported, v_snapshot
      from public.profiles p where p.id = p_target_id;
  elsif p_target_type = 'pod' then
    select p.created_by, jsonb_build_object('name', p.name, 'description', p.description)
           || jsonb_strip_nulls(jsonb_build_object('bannerPhoto', p.banner_photo))
      into v_reported, v_snapshot
      from public.pods p
     where p.id = p_target_id
       and (p.visibility = 'public' or v_uid = any (p.members));
  elsif p_target_type = 'activity' then
    select a.host_id,
           jsonb_build_object('title', a.title, 'hostName', a.host_name, 'podId', a.pod_id)
      into v_reported, v_snapshot
      from public.activities a
     where a.id = p_target_id and public.can_view_activity(a.id);
  else
    -- Room membership only (not the block filter), so a message can still be
    -- reported after its sender was blocked.
    select m.sender_id,
           jsonb_build_object('message', m.message, 'senderName', m.sender_name,
                              'activityId', m.activity_id, 'podId', m.pod_id,
                              'sentAt', m.created_at)
      into v_reported, v_snapshot
      from public.messages m
     where m.id = p_target_id
       and (
         (m.activity_id is not null and public.is_activity_participant(m.activity_id))
         or (m.pod_id is not null and public.is_pod_member(m.pod_id))
       );
  end if;
  if v_snapshot is null then
    raise exception 'That content is no longer available';
  end if;
  if p_target_type in ('user', 'message') and v_reported = v_uid then
    raise exception 'You cannot report yourself';
  end if;

  -- One at a time per reporter, so the checks below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  select r.id into v_id
    from public.reports r
   where r.reporter_id = v_uid and r.target_type = p_target_type
     and r.target_id = p_target_id and r.status = 'open';
  if found then
    return v_id;
  end if;

  if (select count(*) from public.reports r
       where r.reporter_id = v_uid
         and r.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You have reached the daily report limit. Try again tomorrow.';
  end if;

  insert into public.reports
    (reporter_id, target_type, target_id, reason, details, reported_user_id, snapshot)
  values
    (v_uid, p_target_type, p_target_id, p_reason, v_details, v_reported, v_snapshot)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function permissions
-- ---------------------------------------------------------------------------

revoke execute on function public._assert_pod_admin(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.begin_photo_upload(uuid, text, uuid) from public, anon, authenticated;
revoke execute on function public.refuse_photo_upload(uuid, text) from public, anon, authenticated;
revoke execute on function public.finish_photo_upload(uuid, text) from public, anon, authenticated;
revoke execute on function public._queue_avatar_removal() from public, anon, authenticated;
revoke execute on function public._queue_banner_removal() from public, anon, authenticated;
revoke execute on function public.next_photo_removals(integer) from public, anon, authenticated;
grant execute on function public.next_photo_removals(integer) to service_role;
revoke execute on function public.kick_photo_removals() from public, anon, authenticated;
revoke execute on function public.kick_photo_removals_trigger() from public, anon, authenticated;
grant execute on function public.begin_photo_upload(uuid, text, uuid) to service_role;
grant execute on function public.refuse_photo_upload(uuid, text) to service_role;
grant execute on function public.finish_photo_upload(uuid, text) to service_role;
revoke execute on function public.remove_photo(text, uuid) from public, anon;
grant execute on function public.remove_photo(text, uuid) to authenticated;
