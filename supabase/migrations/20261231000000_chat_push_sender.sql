-- =============================================================================
-- Chat pushes say who sent them
-- (replaces claim_push_notifications from 20261118000100_push_notifications.sql)
--
-- A claimed chat_message now carries payload.sender: { id, photo, color }.
-- It is read from the profile when the push goes out, not stored in the
-- outbox, so a photo that was just changed or taken down is never sent.
-- Missing values are left out; a sender who deleted their account has none.
-- =============================================================================

create or replace function public.claim_push_notifications(p_limit integer default 100)
returns table (
  id uuid,
  type text,
  activity_id uuid,
  pod_id uuid,
  payload jsonb,
  tokens text[]
)
language sql security definer set search_path = ''
as $$
  with picked as (
    select o.id
      from public.notification_outbox o
     where o.sent_at is null
       and o.attempts < 5
       and (o.claimed_at is null or o.claimed_at < now() - interval '2 minutes')
     order by o.created_at
     limit greatest(1, least(coalesce(p_limit, 100), 500))
     for update skip locked
  ), claimed as (
    update public.notification_outbox o
       set claimed_at = now(), attempts = o.attempts + 1
      from picked
     where o.id = picked.id
    returning o.*
  )
  select c.id, c.type, c.activity_id, c.pod_id,
         case when p.id is null then c.payload
              else c.payload || jsonb_build_object('sender', jsonb_strip_nulls(
                jsonb_build_object('id', p.id, 'photo', p.profile_photo, 'color', p.avatar_color)))
         end,
         coalesce(
           (select array_agg(t.token order by t.token)
              from public.push_tokens t
             where t.profile_id = any (c.recipient_ids)),
           '{}'
         )
    from claimed c
    left join public.profiles p on c.type = 'chat_message' and p.id = c.actor_id
   order by c.created_at;
$$;

-- `create or replace` keeps the existing grants; stated again so this file
-- stands on its own.
revoke execute on function public.claim_push_notifications(integer) from public, anon, authenticated;
grant  execute on function public.claim_push_notifications(integer) to service_role;
