-- =============================================================================
-- Share links
--
-- podsapp.app/plan and podsapp.app/pod show a small preview to someone who was
-- sent a link, before they have an account. share_preview() is the only thing
-- a signed-out visitor can read, so it decides what a link gives away:
--
--   plan  Only if it is campus-wide and not over: title, category, start, end,
--         open spots, and the pod's name if that pod is public. Never the
--         place, the host or who is going.
--   pod   Public pods, or a private one together with its own invite code:
--         name, description, category and member count. Never who is in it.
--
-- Anything else returns null, so a link can't be used to find out whether a
-- private pod or plan exists.
-- =============================================================================

create function public.share_preview(p_kind text, p_id uuid, p_code text default null)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case p_kind
    when 'plan' then (
      select jsonb_build_object(
               'title', a.title,
               'category', a.category,
               'startsAt', a.start_time,
               'endsAt', a.expires_at,
               'spotsLeft', greatest(0, a.max_participants - a.current_participants),
               'pod', case when p.visibility = 'public' then p.name end)
        from public.activities a
        join public.pods p on p.id = a.pod_id
       where a.id = p_id
         and a.visibility = 'university'
         and a.status = 'active'
         and a.expires_at > now())
    when 'pod' then (
      select jsonb_build_object(
               'name', p.name,
               'description', p.description,
               'category', p.category,
               'members', p.member_count)
        from public.pods p
       where p.id = p_id
         and (p.visibility = 'public'
              or upper(p.invite_code) = upper(trim(p_code))))
  end
$$;

-- On purpose: this one is for visitors without an account.
revoke execute on function public.share_preview(text, uuid, text) from public;
grant  execute on function public.share_preview(text, uuid, text) to anon, authenticated;
