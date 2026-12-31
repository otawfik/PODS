-- =============================================================================
-- Reactions and GIFs in chat
--
-- Reactions live on the message itself, as { "<user id>": "<emoji>" }: one
-- each, and a change reaches open chats through the realtime stream they
-- already listen to. react_to_message() is the only way to write them.
--
-- A GIF is a message whose text is "GIF" (what notifications, chat lists and
-- app versions before 1.0.1 show) plus a link to KLIPY's own servers. The
-- link is stored exactly as KLIPY gave it, as their terms ask.
--
-- Also narrows what a client may write when it sends: before this, a
-- modified app could have set created_at (and would now have been able to
-- send messages with made-up reactions on them).
-- =============================================================================

alter table public.messages
  add column reactions jsonb not null default '{}',
  add column gif_url text check (
    length(gif_url) <= 1000 and gif_url ~ '^https://static[0-9]*[.]klipy[.]com/[^[:space:]]+$'
  ),
  add column gif_width integer check (gif_width between 1 and 4000),
  add column gif_height integer check (gif_height between 1 and 4000),
  add column gif_slug text check (length(gif_slug) between 1 and 300),
  add constraint messages_whole_gif check (
    num_nulls(gif_url, gif_width, gif_height, gif_slug) in (0, 4)
  );

-- Nothing may be edited directly (no policy allows it either).
revoke insert, update on public.messages from anon, authenticated;
grant insert (
  id, activity_id, pod_id, sender_id, sender_name, message,
  gif_url, gif_width, gif_height, gif_slug
) on public.messages to authenticated;

-- React, change your reaction, or (null) take it back.
-- The list matches src/constants/reactions.ts; a test compares them.
create function public.react_to_message(p_message_id uuid, p_emoji text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.require_user();
begin
  if p_emoji is not null and p_emoji <> all (array[
    '❤️', '👍', '😂', '😮', '😢', '🔥', '👎', '🙏', '👏', '🎉', '💯', '😍',
    '🥹', '😭', '🤣', '😊', '😎', '🤔', '🙄', '😴', '😅', '😬', '🤯', '🥳',
    '😡', '💀', '👀', '🤝', '💪', '🙌', '✅', '❌', '❓', '⭐', '☕', '🍕',
    '📚', '🏀', '⚽', '🎮', '🎵', '🚀'
  ]) then
    raise exception 'That reaction isn’t available';
  end if;
  update public.messages m
     set reactions = case
           when p_emoji is null then m.reactions - v_uid::text
           else m.reactions || jsonb_build_object(v_uid::text, p_emoji)
         end
   where m.id = p_message_id
     and (
       (m.activity_id is not null and public.is_activity_participant(m.activity_id))
       or (m.pod_id is not null and public.is_pod_member(m.pod_id))
     )
     and not public.is_blocked_with(m.sender_id);
  if not found then
    raise exception 'That message is no longer available';
  end if;
end;
$$;
revoke execute on function public.react_to_message(uuid, text) from public, anon;
grant execute on function public.react_to_message(uuid, text) to authenticated;

-- A report about a GIF says which one, so it can be taken down at KLIPY too.
create function public._report_gif()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.snapshot := new.snapshot || coalesce(
    (select jsonb_build_object('gifUrl', m.gif_url, 'gifSlug', m.gif_slug)
       from public.messages m
      where m.id = new.target_id and m.gif_url is not null),
    '{}'
  );
  return new;
end;
$$;
revoke execute on function public._report_gif() from public, anon, authenticated;

create trigger reports_gif
  before insert on public.reports
  for each row when (new.target_type = 'message')
  execute function public._report_gif();

-- Unchanged except for reactions in step 4.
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
  -- Their reactions to everyone else's.
  update public.messages set reactions = reactions - p_user_id::text
   where reactions ? p_user_id::text;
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
