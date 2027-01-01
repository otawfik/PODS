# PODS

PODS is a campus app for college students. **Pods** are communities (public, or private with an invite code) around a shared interest: a study group, pickup basketball, a food crawl. **Activities** are time-bound posts inside a pod ("Library grind, 7–10pm, 5 spots"), visible to the pod or, if the host chooses, to everyone at the same university. Members request a spot and the host approves (or the activity auto-approves). Each activity has a temporary chat that is cleared when the activity expires.

Sign-up is limited to `.edu` emails, verified with an emailed 6-digit code. A student's university is derived from their email domain on the server and decides what campus-wide content they can see. Pod recommendations are ranked by Claude in a Supabase Edge Function, with a keyword heuristic as fallback. Roadmap and decisions: [docs/pods-roadmap.md](docs/pods-roadmap.md); work packages: [docs/phase-0-work-packages.md](docs/phase-0-work-packages.md).

## Stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript 6 (strict), React Navigation 7 (native stack + bottom tabs)
- UI theme "Campus Paper": tokens in `src/constants/colors.ts` (light + dark), fonts Fraunces (headlines) + Inter via `@expo-google-fonts`, loaded in `App.tsx`
- Maps: `react-native-maps` (Apple Maps on iOS; Android dev/prod builds need a Google Maps API key) and `expo-location` (foreground permission only; a viewer's own location never leaves the device). Activities carry an optional pin (`location_*` columns, `create_activity` params)
- Supabase: Postgres with Row Level Security; business rules as `SECURITY DEFINER` RPC functions in `supabase/migrations/`; Auth with emailed 6-digit codes plus a `before user created` hook (.edu only); Realtime for chat; `pg_cron` for activity expiry
- Edge Functions (Deno) in `supabase/functions/`: `recommend-pods` calls Claude via `@anthropic-ai/sdk` (default `claude-opus-5-5`, override with the `RECOMMENDATION_MODEL` secret) and caches per student in `public.pod_recommendations` (service role only). Pin `npm:` imports to versions at least ~2 weeks old: Deno blocks packages under 24 h old. `send-push` drains `notification_outbox` (filled by triggers on `activities`) to the Expo Push API. `delete-account` deletes the caller's account: `public.delete_account_data(uid)` (service role only) scrubs the membership arrays first, then `auth.admin.deleteUser`; any new table or array column that references a user must be added to that function and to `supabase/tests/account-deletion.test.mjs`
- Photos (profile photos, pod banners): the app never writes to Storage. It sends a JPEG to the `photos` Edge Function, which strips metadata (`_shared/photo.ts`), has Claude check it (`claude-haiku-5-5`, override with `PHOTO_CHECK_MODEL`; key in `PHOTO_CHECK_API_KEY`, separate from `ANTHROPIC_API_KEY` so photos don't switch on Claude for suggestions), then stores it. No clear yes, no photo. Unused files are queued by triggers in `photo_removals` and swept by the same function. Deploy it with `--no-verify-jwt` (it checks the JWT itself)
- Chat: `ChatPane` (list, composer, menus) + `useChatRoom` (instant sending, retry, reactions). Reactions are a JSON map on `messages`, written only by `react_to_message`; its emoji list must match `src/constants/reactions.ts` (tested). GIFs come from KLIPY straight to the phone (`src/services/gifs.ts`), as their terms require: no proxying, storing or re-ordering
- Reports: `report_content` saves to `public.reports`; a trigger then pushes an alert (kind and reason only) to everyone in `public.moderators`, a table filled by hand. Read and close reports in the SQL editor (queries at the top of `20270102000000_report_alerts.sql`)
- Weekly plans: `activities.repeat_time_zone` (null = one-off) is set by `set_activity_repeat`; when such a plan expires, a trigger posts next week's at the same local time. It stops after 3 weeks with only the host in it
- Plan reminders: `send_plan_reminders()` (pg_cron, every 5 minutes) queues one push about an hour before a plan starts, for the people going and for the host
- Share links: `src/utils/share.ts` makes `https://podsapp.app/plan/?i=<id>` and `/pod/?i=<id>` (a private pod adds `#<invite code>`). iPhones with the app open them in it (`associatedDomains` + `site/.well-known/apple-app-site-association`, parsed in `src/navigation/linking.ts`); everyone else gets `site/plan` or `site/pod`. `public.share_preview` is the only thing signed-out visitors can read, so it decides what a link gives away: never the place, the host or who is going
- Push: `expo-notifications` (`src/services/notifications.ts`); needs an EAS dev build with a `projectId`, so it is skipped in Expo Go on Android, simulators and web. Chat pushes show the sender's name and photo: `targets/notifications/` is a Swift notification service extension, added to the build by `@bacons/apple-targets`, that reads `data.sender` (`_shared/push.ts`). It has its own bundle ID (`app.podsapp.pods.notifications`) and needs a new build to change

## Layout

```
src/
  components/   Reusable UI (PodCard, ActivityCard, MessageBubble, ...)
  screens/      auth/, discover/, pods/, host/, messages/, profile/  (*Screen.tsx)
  services/     All data access (Supabase queries, RPCs, Edge Function calls)
  navigation/   Stack and tab navigators
  context/      AuthContext, ThemeContext
  constants/    Categories, tags, colors, university domains
  types/        Shared types and navigation param lists
supabase/
  migrations/   Numbered SQL migrations (schema, RLS, RPCs, hooks, cron)
  functions/    Edge Functions; _shared/ holds runtime-agnostic code (no imports)
  tests/        Database tests (PGlite: real Postgres in WASM, no Docker); helpers.mjs has the shared setup
  seed.sql      Demo data for development projects (re-runnable; tested by tests/seed.test.mjs)
targets/        Native iPhone add-ons built into the app (Swift)
scripts/        eval-recommendations.ts + eval-data/
__tests__/      Jest tests (jest-expo)
```

## Commands

```bash
cp .env.example .env        # fill in Supabase URL + publishable key
npx expo start -c           # run the app (Expo Go / web)
npm run lint                # ESLint (eslint-config-expo + prettier)
npm run typecheck           # tsc --noEmit (excludes Deno function entry points)
npm test                    # Jest unit/component tests
npm run test:db             # apply all migrations to PGlite, test RLS/RPCs/hook/cron and seed.sql
npm run eval:recs           # recommendation eval (add -- --claude to include the LLM)
(cd supabase/functions && npx deno@2 check */index.ts)   # type-check Edge Functions
(cd supabase/functions && npx deno@2 test --allow-env)   # run Edge Function handlers (fetch stubbed)
```

## Conventions

- Screens are `*Screen.tsx`; one component per file.
- Data access goes only through `src/services/` (moving to `src/api/` in Phase 3). Screens never call `supabase` directly.
- Services map snake_case rows to camelCase types (`toPod`, `toActivity`, `toUser`).
- `supabase/functions/_shared/*.ts` must stay import-free so Deno, Node (eval) and Jest can all load it.

## Rules

- Never use `any` (existing `catch (err: any)` blocks are legacy; use `unknown` in new code).
- Never use `Alert.alert` for validation errors; show inline field errors instead.
- No raw hex colors outside `src/constants/colors.ts` (becoming `src/theme/` in Phase 3). Text on a `primary` background uses `onPrimary`, on `ink` uses `onInk`, on `danger`/`success` uses `onStatus` (they differ between light and dark).
- Import `Text` and `TextInput` from `src/components/Typography`, not `react-native`: they apply the Inter/Fraunces font files by `fontWeight`. Headings set `fontFamily: FONTS.display` (`src/constants/typography.ts`).
- Every new screen handles loading, empty and error states.
- Business rules live in the backend (RLS + RPC), never only in the client. Clients may update only `profiles.display_name, bio, major, interests, avatar_color, cover_color, class_year, pronouns` (photos go through the `photos` function) and, as pod admin, `pods.name, description, category, banner_color, banner_pattern`; identity columns (`email`, `university`, counters, `pods_joined`) are server-owned.
- Schema changes are new numbered migration files, never edits to applied ones. Add a test to `supabase/tests/*.test.mjs` (e.g. `db.test.mjs`, `push.test.mjs`) for any new policy or RPC. New `public` functions get EXECUTE granted to `anon`/`authenticated` by Supabase default, so revoke explicitly when they are internal.
- Secrets (`ANTHROPIC_API_KEY`, `PHOTO_CHECK_API_KEY`, `PUSH_WEBHOOK_SECRET`, `EXPO_ACCESS_TOKEN`, service role key) live only in Supabase function secrets (and the push webhook secret also in Supabase Vault for `pg_net`), never in `.env` or app code. (`EXPO_PUBLIC_KLIPY_KEY` is not one: like the Supabase publishable key it is made to ship in the app.)
- Keep PRs under ~400 lines. Run `npm run lint && npm run typecheck && npm test && npm run test:db` before opening one.
