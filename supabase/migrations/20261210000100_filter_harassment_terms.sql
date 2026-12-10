-- =============================================================================
-- PODS — content filter: treat harassment terms as severe
--
-- Run once in the Supabase SQL Editor after 20261210000000_content_filter.sql.
--
-- "cunt", "whore" and "slut" are mostly used in chat to harass, not as
-- everyday swearing, so they move from 'profanity' (blocked in public text,
-- allowed in chat) to 'severe' (blocked everywhere, chat included).
-- Safe to run more than once.
-- =============================================================================

update public.blocked_terms
   set severity = 'severe'
 where term in ('cunt', 'whore', 'slut');
