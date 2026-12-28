-- =============================================================================
-- PODS — demo data for Apple's app reviewer. Made for the LIVE project.
--
-- Run it in the Supabase SQL Editor, in this order:
--   1. Run this file once. It allowlists review@podsapp.app for sign-up.
--   2. Authentication → Users → Add user: review@podsapp.app, a password, and
--      "Auto Confirm User" on. Never write the password in this repo.
--   3. Run this file again. It puts the reviewer in the demo pods.
-- Re-run it just before each submission: activity times are relative to now().
-- To remove the demo data, run only the "Remove" block.
--
-- Students never see any of this: every demo pod is private, and the
-- campus-wide activities belong to "Demo University" (public pods would be
-- listed to students at every school). Demo people have ids starting
-- 5eedde00, have no password and cannot sign in. Nothing else is touched.
-- =============================================================================

begin;

insert into public.signup_email_allowlist (email, note)
values ('review@podsapp.app', 'App Store review demo account')
on conflict (email) do nothing;

insert into public.universities (domain, name)
values ('podsapp.app', 'Demo University')
on conflict (domain) do update set name = excluded.name;

-- ---------------------------------------------------------------------------
-- Remove what an earlier run created
-- ---------------------------------------------------------------------------

update public.profiles pr
   set pods_joined = array(
         select p from unnest(pr.pods_joined) with ordinality as t(p, i)
          where p not in (select id from public.pods
                           where created_by::text like '5eedde00-%')
          order by i)
 where pr.pods_joined && array(select id from public.pods
                                where created_by::text like '5eedde00-%');

delete from public.pods where created_by::text like '5eedde00-%';
delete from auth.users where id::text like '5eedde00-%';

-- ---------------------------------------------------------------------------
-- Helpers (temporary: gone when the session ends)
-- ---------------------------------------------------------------------------

create or replace function pg_temp.demo_uid(n integer) returns uuid
language sql immutable as $$
  select ('5eedde00-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

create or replace function pg_temp.act_as(p_uid uuid) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', p_uid::text, true)
$$;

create or replace function pg_temp.demo_activity(
  p_host integer, p_pod uuid, p_title text, p_category text, p_tags text[],
  p_starts interval, p_length interval, p_max integer, p_visibility text, p_auto boolean,
  p_place text, p_lat double precision, p_lng double precision, p_joining integer[]
) returns uuid language plpgsql as $$
declare
  v_id uuid;
  n integer;
begin
  perform pg_temp.act_as(pg_temp.demo_uid(p_host));
  v_id := public.create_activity(
    p_pod,
    (select display_name from public.profiles where id = pg_temp.demo_uid(p_host)),
    p_title, p_category, p_tags, now() + p_starts, now() + p_starts + p_length,
    p_max, p_visibility, p_auto, p_place, null, p_lat, p_lng);
  foreach n in array p_joining loop
    perform pg_temp.act_as(pg_temp.demo_uid(n));
    perform public.request_join_activity(v_id);
  end loop;
  return v_id;
end;
$$;

create or replace function pg_temp.demo_say(
  p_activity uuid, p_pod uuid, p_sender integer, p_ago interval, p_message text
) returns void language sql as $$
  insert into public.messages (activity_id, pod_id, sender_id, sender_name, message, created_at)
  select p_activity, p_pod, id, display_name, p_message, now() - p_ago
    from public.profiles where id = pg_temp.demo_uid(p_sender)
$$;

-- ---------------------------------------------------------------------------
-- People. The token columns are '' rather than null because Supabase Auth
-- fails to read users whose token columns are null.
-- ---------------------------------------------------------------------------

insert into auth.users (
  id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select pg_temp.demo_uid(n), '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', email,
       jsonb_build_object('display_name', name), '{}'::jsonb, '', '', '', ''
  from (values
    (1, 'Maya Chen',       'demo+maya@podsapp.app'),
    (2, 'Jordan Alvarez',  'demo+jordan@podsapp.app'),
    (3, 'Priya Natarajan', 'demo+priya@podsapp.app'),
    (4, 'Lucas Ferreira',  'demo+lucas@podsapp.app'),
    (5, 'Sofia Rossi',     'demo+sofia@podsapp.app')
  ) as p(n, name, email);

update public.profiles pr
   set major = d.major, bio = d.bio, interests = d.interests
  from (values
    (1, 'Computer Science', 'Usually at the library or the climbing wall.', '{Coding,Climbing,Coffee}'::text[]),
    (2, 'Computer Engineering', 'Ask me about pointers.', '{Coding,Study groups,Basketball}'),
    (3, 'Data Science', 'Whiteboard enthusiast.', '{Coding,Study groups,Cooking}'),
    (4, 'Mechanical Engineering', 'Left-handed point guard.', '{Basketball,Soccer}'),
    (5, 'Economics', 'Will travel for dumplings.', '{Cooking,Coffee}')
  ) as d(n, major, bio, interests)
 where pr.id = pg_temp.demo_uid(d.n);

-- ---------------------------------------------------------------------------
-- Pods, activities and chat
-- ---------------------------------------------------------------------------

do $$
declare
  study uuid; hoops uuid; food uuid;
  v_pod uuid; a uuid;
  n integer;
  v_reviewer uuid := (select id from auth.users where email = 'review@podsapp.app');
begin
  perform pg_temp.act_as(pg_temp.demo_uid(1));
  study := public.create_pod('CS Study Group', 'Problem sets, exam review and project help.', 'Study', 'private', '#6C63FF');
  perform pg_temp.act_as(pg_temp.demo_uid(4));
  hoops := public.create_pod('Pickup Basketball', 'Open runs most evenings. All levels, call your own fouls.', 'Sports', 'private', '#F97316');
  perform pg_temp.act_as(pg_temp.demo_uid(5));
  food := public.create_pod('Friday Food Crawl', 'Cheap eats near campus, one spot at a time.', 'Food', 'private', '#EF4444');

  -- The reviewer is not in the food pod, so joining by code can be tested.
  update public.pods set invite_code = 'DEMOFD' where id = food;

  foreach v_pod in array array[study, hoops, food] loop
    for n in 1..5 loop
      perform pg_temp.act_as(pg_temp.demo_uid(n));
      perform public.join_pod(v_pod, (select invite_code from public.pods where id = v_pod));
    end loop;
  end loop;

  if v_reviewer is not null then
    update public.profiles
       set display_name = 'Alex Reviewer', university = public.university_for_email('review@podsapp.app')
     where id = v_reviewer;
    perform pg_temp.act_as(v_reviewer);
    perform public.join_pod(study, (select invite_code from public.pods where id = study));
    perform public.join_pod(hoops, (select invite_code from public.pods where id = hoops));
  end if;

  -- Soon: makes the Home tab look like a normal day.
  perform pg_temp.demo_activity(1, study, 'Problem set session', 'Study', '{Study Group}',
    '3 hours', '3 hours', 6, 'pod', true, 'Boston Public Library', 42.3493, -71.0781, array[2, 3]);
  perform pg_temp.demo_activity(4, hoops, '3v3 pickup game', 'Sports', '{Casual}',
    '5 hours', '2 hours', 6, 'university', true, null, null, null, array[2, 5]);

  -- Later: still open if the review takes a week or two.
  a := pg_temp.demo_activity(2, study, 'Midterm review', 'Study', '{Study Group,Free}',
    '10 days', '3 hours', 12, 'university', true, 'Boston Public Library', 42.3493, -71.0781, array[1, 3, 5]);
  perform pg_temp.demo_say(a, null, 2, '50 minutes', 'I booked the big table on the second floor.');
  perform pg_temp.demo_say(a, null, 1, '40 minutes', 'Bringing whiteboard markers.');
  perform pg_temp.demo_say(a, null, 3, '12 minutes', 'Can we start with chapter 4?');
  if v_reviewer is not null then
    perform pg_temp.act_as(v_reviewer);
    perform public.request_join_activity(a);
  end if;

  perform pg_temp.demo_activity(4, hoops, 'Weekend basketball run', 'Sports', '{Casual,Beginner}',
    '12 days', '2 hours', 10, 'pod', true, null, null, null, array[1, 2]);
  perform pg_temp.demo_activity(3, study, 'Whiteboard interview practice', 'Study', '{Advanced}',
    '14 days', '2 hours', 4, 'pod', false, null, null, null, array[]::integer[]);
  perform pg_temp.demo_activity(5, food, 'Dumpling night', 'Food', '{Casual}',
    '11 days', '2 hours', 5, 'university', true, null, null, null, array[1, 4]);

  perform pg_temp.demo_say(null, study, 1, '2 days', 'Welcome! Post a session whenever you are working on something.');
  perform pg_temp.demo_say(null, study, 3, '1 day', 'Is the midterm cumulative?');
  perform pg_temp.demo_say(null, study, 2, '23 hours', 'Everything through week 7. Review session is posted.');
  perform pg_temp.demo_say(null, hoops, 4, '4 hours', 'Bring a dark and a light shirt.');

  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

commit;

-- Expect 5 people, 3 pods, 6 activities; reviewer_pods is 2 after step 3.
select
  (select count(*) from public.profiles where id::text like '5eedde00-%') as people,
  (select count(*) from public.pods where created_by::text like '5eedde00-%') as pods,
  (select count(*) from public.activities where host_id::text like '5eedde00-%') as activities,
  (select cardinality(pods_joined) from public.profiles where email = 'review@podsapp.app') as reviewer_pods;
