// Supabase Edge Function: POST /functions/v1/photos
//
// Two callers:
//   A signed-in student, to set a profile photo or a pod banner. Body:
//     { kind: 'avatar', image: <base64 JPEG>, consent: true }
//     { kind: 'banner', podId, image, consent: true }
//   The database, to delete files nobody uses any more (see
//   kick_photo_removals). Body { action: 'sweep' } + the x-push-secret header.
//
// Every photo is checked by Claude before it is stored. If the check can't
// run (no PHOTO_CHECK_API_KEY, an outage, an unclear answer) the photo is
// turned away: nothing unchecked is ever shown.
//
// Deploy (after migration 20261230000000_photos_and_profile_extras.sql):
//   supabase secrets set PHOTO_CHECK_API_KEY=...     (once)
//   supabase functions deploy photos --no-verify-jwt
// --no-verify-jwt because the sweep has no user; the handler verifies the
// student's JWT itself.

import { handler } from './handler.ts';

Deno.serve(handler);
