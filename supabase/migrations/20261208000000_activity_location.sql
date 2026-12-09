-- =============================================================================
-- PODS — activity location (map feature)
--
-- Run once in the Supabase dashboard AFTER 20261009000000_initial_schema.sql:
-- SQL Editor → New query → paste → Run.
--
-- Adds an optional place to each activity: a display name the host typed
-- ("Mugar Library, 3rd floor"), a resolved street address, and the pin's
-- coordinates. The location is a plain column on the activity row, so the
-- existing RLS policy decides who can see it (pod members, or same-university
-- users for university-wide activities). Viewers' own locations are never
-- sent to the server — the app only uses them on the device.
-- =============================================================================

alter table public.activities
  add column location_name    text,
  add column location_address text,
  add column location_lat     double precision,
  add column location_lng     double precision;

alter table public.activities
  add constraint activities_location_coords_check check (
    (location_lat is null and location_lng is null)
    or (
      location_lat is not null and location_lng is not null
      and location_lat between -90 and 90
      and location_lng between -180 and 180
    )
  ),
  add constraint activities_location_name_length check (char_length(location_name) <= 120),
  add constraint activities_location_address_length check (char_length(location_address) <= 300);

-- create_activity gains four optional location parameters. Postgres treats a
-- different argument list as a different function, so drop the old one first.
drop function public.create_activity(
  uuid, text, text, text, text[], timestamptz, timestamptz, integer, text, boolean
);

create function public.create_activity(
  p_pod_id uuid,
  p_host_name text,
  p_title text,
  p_category text,
  p_tags text[],
  p_start_time timestamptz,
  p_expires_at timestamptz,
  p_max_participants integer,
  p_visibility text,
  p_auto_approve boolean,
  p_location_name text default null,
  p_location_address text default null,
  p_location_lat double precision default null,
  p_location_lng double precision default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.require_user();
  v_university text;
  v_id uuid;
  v_location_name text := nullif(btrim(coalesce(p_location_name, '')), '');
  v_location_address text := nullif(btrim(coalesce(p_location_address, '')), '');
begin
  if not public.is_pod_member(p_pod_id) then
    raise exception 'You must be a pod member to post an activity';
  end if;
  if (p_location_lat is null) <> (p_location_lng is null) then
    raise exception 'Location needs both latitude and longitude';
  end if;
  -- An address without a pin can't be shown on a map; keep the text only
  -- when there is a pin to go with it.
  if p_location_lat is null then
    v_location_address := null;
  end if;

  select coalesce(nullif(university, ''), 'Unknown University')
    into v_university
    from public.profiles where id = v_uid;

  insert into public.activities (
    pod_id, host_id, host_name, title, category, tags, start_time, expires_at,
    max_participants, current_participants, participants, pending_requests,
    status, visibility, university, auto_approve,
    location_name, location_address, location_lat, location_lng
  )
  values (
    p_pod_id, v_uid, coalesce(p_host_name, ''), p_title, p_category,
    coalesce(p_tags, '{}'), p_start_time, p_expires_at,
    p_max_participants, 1, array[v_uid], '{}',
    'active', p_visibility, coalesce(v_university, 'Unknown University'),
    coalesce(p_auto_approve, false),
    v_location_name, v_location_address, p_location_lat, p_location_lng
  )
  returning id into v_id;

  update public.profiles set posts_count = posts_count + 1 where id = v_uid;
  return v_id;
end;
$$;

-- New functions are executable by PUBLIC by default; match the rest of the
-- schema (signed-in users only).
revoke execute on function public.create_activity(
  uuid, text, text, text, text[], timestamptz, timestamptz, integer, text, boolean,
  text, text, double precision, double precision
) from public, anon;
grant execute on function public.create_activity(
  uuid, text, text, text, text[], timestamptz, timestamptz, integer, text, boolean,
  text, text, double precision, double precision
) to authenticated;

-- Tell the API layer (PostgREST) to pick up the new function signature now.
notify pgrst, 'reload schema';
