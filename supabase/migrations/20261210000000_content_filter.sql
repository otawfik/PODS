-- =============================================================================
-- PODS — objectionable-content filter (App Store guideline 1.2)
--
-- Run once in the Supabase SQL Editor after the earlier migrations.
--
-- A word list in public.blocked_terms, checked by triggers whenever someone
-- writes text other students will read. The check runs in the database, so
-- no client can skip it, and editing the list needs no app update:
--
--   insert into public.blocked_terms (term, severity) values ('word', 'severe');
--
-- Two levels:
--   severe     slurs, explicit sexual terms, self-harm taunts. Blocked
--              everywhere, chat included.
--   profanity  ordinary swearing. Blocked in public text (pod names and
--              descriptions, activity titles, tags and place names, profile
--              fields) but allowed in chat messages.
--
-- Matching (see _filter_normalize / _filter_pattern):
--   * lower-case; accents stripped; common look-alikes mapped back to
--     letters (@ 4 -> a, 3 -> e, 1 ! -> i, 0 -> o, $ 5 -> s, | -> l, 7 -> t)
--   * anything else that isn't a letter becomes a space, and runs of
--     single letters are joined ("f.u.c.k", "f u c k" -> "fuck")
--   * whole words only, so "class", "assignment", "Scunthorpe" and
--     "summa cum laude" pass; each letter may repeat ("fuuuck")
--   * match_prefix terms also catch longer words that start with them
--     ("fuck" -> "fucking"); leave it off when real words share the start
--     ("retard" would catch "retardant", so its forms are listed instead)
--
-- Report details are not filtered: people need to quote what they report.
-- Existing rows are not re-checked; only new writes are.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Normalization and patterns
-- ---------------------------------------------------------------------------

create function public._filter_normalize(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
  v_out  text := '';
  v_buf  text := '';
  v_tok  text;
begin
  v_text := translate(
    lower(coalesce(p_text, '')),
    'áàâäãåéèêëíìîïóòôöõúùûüñç@4310$5!|7',
    'aaaaaaeeeeiiiiooooouuuuncaaeiossilt'
  );
  v_text := btrim(regexp_replace(v_text, '[^a-z]+', ' ', 'g'));
  if v_text = '' then
    return '';
  end if;
  -- Join runs of single letters so spaced-out words are seen whole.
  foreach v_tok in array string_to_array(v_text, ' ') loop
    if length(v_tok) = 1 then
      v_buf := v_buf || v_tok;
    else
      if v_buf <> '' then
        v_out := v_out || ' ' || v_buf;
        v_buf := '';
      end if;
      v_out := v_out || ' ' || v_tok;
    end if;
  end loop;
  if v_buf <> '' then
    v_out := v_out || ' ' || v_buf;
  end if;
  return btrim(v_out);
end;
$$;

-- '\mf+u+c+k+\M': word start, each letter one or more times, word end
-- (dropped for prefix terms); spaces in phrases match any whitespace.
create function public._filter_pattern(p_term text, p_prefix boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select '\m'
    || replace(regexp_replace(p_term, '([a-z])', '\1+', 'g'), ' ', '\s+')
    || case when p_prefix then '' else '\M' end;
$$;

-- ---------------------------------------------------------------------------
-- The list
-- ---------------------------------------------------------------------------

create table public.blocked_terms (
  term          text primary key
    check (term ~ '^[a-z]+( [a-z]+)*$' and length(term) between 2 and 60),
  severity      text not null check (severity in ('severe', 'profanity')),
  match_prefix  boolean not null default false,
  pattern       text generated always as (public._filter_pattern(term, match_prefix)) stored
);

-- No policies and no grants: app users can't read or change the list.
alter table public.blocked_terms enable row level security;
revoke all on public.blocked_terms from public, anon, authenticated;

insert into public.blocked_terms (term, severity, match_prefix) values
  -- Racial and ethnic slurs
  ('nigger', 'severe', true),
  ('nigga', 'severe', true),
  ('chink', 'severe', false),
  ('chinks', 'severe', false),
  ('gook', 'severe', false),
  ('gooks', 'severe', false),
  ('spic', 'severe', false),
  ('spics', 'severe', false),
  ('wetback', 'severe', true),
  ('kike', 'severe', false),
  ('kikes', 'severe', false),
  ('beaner', 'severe', true),
  ('raghead', 'severe', true),
  ('towelhead', 'severe', true),
  ('jigaboo', 'severe', true),
  ('porch monkey', 'severe', true),
  ('zipperhead', 'severe', true),
  ('paki', 'severe', false),
  ('pakis', 'severe', false),
  -- Homophobic, transphobic and ableist slurs
  ('faggot', 'severe', true),
  ('fag', 'severe', false),
  ('fags', 'severe', false),
  ('tranny', 'severe', false),
  ('trannies', 'severe', false),
  ('shemale', 'severe', true),
  ('retard', 'severe', false),
  ('retards', 'severe', false),
  ('retarded', 'severe', false),
  -- Self-harm taunts and hate slogans
  ('kys', 'severe', false),
  ('kill yourself', 'severe', false),
  ('kill urself', 'severe', false),
  ('kill ur self', 'severe', false),
  ('hang yourself', 'severe', false),
  ('neck yourself', 'severe', false),
  ('heil hitler', 'severe', false),
  ('sieg heil', 'severe', false),
  -- Explicit sexual terms
  ('porn', 'severe', true),
  ('blowjob', 'severe', true),
  ('handjob', 'severe', true),
  ('rimjob', 'severe', true),
  ('gangbang', 'severe', true),
  ('creampie', 'severe', true),
  ('cumshot', 'severe', true),
  ('jizz', 'severe', true),
  ('dildo', 'severe', true),
  ('hentai', 'severe', false),
  ('send nudes', 'severe', false),
  -- Profanity: blocked in public text, allowed in chat
  ('fuck', 'profanity', true),
  ('motherfuck', 'profanity', true),
  ('fck', 'profanity', true),
  ('shit', 'profanity', false),
  ('shits', 'profanity', false),
  ('shitty', 'profanity', false),
  ('shithead', 'profanity', true),
  ('shitshow', 'profanity', true),
  ('bullshit', 'profanity', true),
  ('bitch', 'profanity', true),
  ('cunt', 'profanity', true),
  ('asshole', 'profanity', true),
  ('ass', 'profanity', false),
  ('dumbass', 'profanity', true),
  ('jackass', 'profanity', true),
  ('bastard', 'profanity', true),
  ('whore', 'profanity', true),
  ('slut', 'profanity', true),
  ('dickhead', 'profanity', true),
  ('pussy', 'profanity', false),
  ('twat', 'profanity', true),
  ('wanker', 'profanity', true);

-- ---------------------------------------------------------------------------
-- The check
-- ---------------------------------------------------------------------------

-- The first blocked term found in p_text, or null. Severe terms always count;
-- profanity only when p_include_profanity.
create function public.find_blocked_term(p_text text, p_include_profanity boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_norm text := public._filter_normalize(p_text);
begin
  if v_norm = '' then
    return null;
  end if;
  return (
    select term
      from public.blocked_terms
     where (severity = 'severe' or p_include_profanity)
       and v_norm ~ pattern
     order by severity desc, term
     limit 1
  );
end;
$$;

-- Raises the error the app shows, e.g. "That message contains language
-- that isn't allowed on Pods." The term itself is never echoed back.
create function public._assert_clean(p_text text, p_what text, p_include_profanity boolean)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.find_blocked_term(p_text, p_include_profanity) is not null then
    raise exception 'That % contains language that isn''t allowed on Pods. Please reword it.', p_what
      using hint = 'content_filter';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function public._filter_pods()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.name is distinct from old.name then
    perform public._assert_clean(new.name, 'pod name', true);
  end if;
  if tg_op = 'INSERT' or new.description is distinct from old.description then
    perform public._assert_clean(new.description, 'pod description', true);
  end if;
  return new;
end;
$$;

create trigger pods_content_filter
  before insert or update of name, description on public.pods
  for each row execute function public._filter_pods();

create function public._filter_activities()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.title is distinct from old.title then
    perform public._assert_clean(new.title, 'activity title', true);
  end if;
  if tg_op = 'INSERT' or new.tags is distinct from old.tags then
    perform public._assert_clean(array_to_string(new.tags, ' '), 'tag', true);
  end if;
  if tg_op = 'INSERT' or new.location_name is distinct from old.location_name then
    perform public._assert_clean(new.location_name, 'place name', true);
  end if;
  return new;
end;
$$;

create trigger activities_content_filter
  before insert or update of title, tags, location_name on public.activities
  for each row execute function public._filter_activities();

-- Chat: severe terms only.
create function public._filter_messages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._assert_clean(new.message, 'message', false);
  return new;
end;
$$;

create trigger messages_content_filter
  before insert or update of message on public.messages
  for each row execute function public._filter_messages();

-- Profiles. A sign-up must never fail here (the error would surface as a
-- vague auth error), so a blocked display name at sign-up is replaced with
-- 'Member'. Edits afterwards get the normal error.
create function public._filter_profiles()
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
  if new.interests is distinct from old.interests then
    perform public._assert_clean(array_to_string(new.interests, ' '), 'interest', true);
  end if;
  return new;
end;
$$;

create trigger profiles_content_filter
  before insert or update of display_name, bio, major, interests on public.profiles
  for each row execute function public._filter_profiles();

-- Internal: only the triggers call these.
revoke execute on function public._filter_normalize(text) from public, anon, authenticated;
revoke execute on function public._filter_pattern(text, boolean) from public, anon, authenticated;
revoke execute on function public.find_blocked_term(text, boolean) from public, anon, authenticated;
revoke execute on function public._assert_clean(text, text, boolean) from public, anon, authenticated;
revoke execute on function public._filter_pods() from public, anon, authenticated;
revoke execute on function public._filter_activities() from public, anon, authenticated;
revoke execute on function public._filter_messages() from public, anon, authenticated;
revoke execute on function public._filter_profiles() from public, anon, authenticated;
