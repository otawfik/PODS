// Request handler for photos (see index.ts for the overview).
// Kept separate from Deno.serve so handler.test.ts can call it directly.

import { decodeBase64, encodeBase64 } from 'jsr:@std/encoding@1.0.10/base64';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.117.3';
import Anthropic from 'npm:@anthropic-ai/sdk@1.6.0';
import {
  buildPhotoCheck,
  cleanJpeg,
  fitsRules,
  PHOTO_CHECK_MODEL,
  PHOTO_RULES,
  type PhotoKind,
  readVerdict,
  type Verdict,
} from '../_shared/photo.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** Largest body we'll read: a 1 MB banner as base64, plus the JSON around it. */
const MAX_BODY = 1_500_000;
const SWEEP_BATCH = 100;
const encoder = new TextEncoder();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/** Constant-time string comparison for the shared secret. */
function sameSecret(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const adminClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

// ---------------------------------------------------------------------------
// Sweep
// ---------------------------------------------------------------------------

type Removal = { id: number; bucket: string; path: string };

async function sweep(admin: SupabaseClient): Promise<Response> {
  // Leaves out photos that an open report still needs.
  const { data, error } = await admin.rpc('next_photo_removals', { p_limit: SWEEP_BATCH });
  if (error) {
    console.error('photos: could not read the removal queue', error.message);
    return json({ error: 'Sweep failed' }, 500);
  }
  const rows = (data ?? []) as Removal[];
  let removed = 0;
  for (const bucket of new Set(rows.map((r) => r.bucket))) {
    const mine = rows.filter((r) => r.bucket === bucket);
    // A file that is already gone isn't an error, so retries are safe.
    const { error: removeError } = await admin.storage.from(bucket).remove(mine.map((r) => r.path));
    if (removeError) {
      console.error('photos: could not delete files', bucket, removeError.message);
      continue;
    }
    const { error: clearError } = await admin
      .from('photo_removals')
      .delete()
      .in(
        'id',
        mine.map((r) => r.id),
      );
    if (clearError) console.error('photos: could not clear the queue', clearError.message);
    else removed += mine.length;
  }
  return json({ removed });
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

async function check(
  apiKey: string,
  kind: PhotoKind,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Verdict> {
  const model = Deno.env.get('PHOTO_CHECK_MODEL') || PHOTO_CHECK_MODEL;
  const client = new Anthropic({ apiKey, timeout: 20_000, maxRetries: 1 });
  try {
    const reply = await client.messages.create(buildPhotoCheck(kind, encodeBase64(bytes), model));
    const text = reply.content.find((b) => b.type === 'text');
    return readVerdict(reply.stop_reason, text?.type === 'text' ? text.text : undefined);
  } catch (err) {
    if (!(err instanceof Anthropic.APIError)) throw err;
    console.error('photos: check failed', err.status, err.message);
    return { result: 'unknown' };
  }
}

const TRY_LATER = 'We couldn’t check your photo just now. Please try again in a moment.';

async function upload(req: Request, body: Record<string, unknown>): Promise<Response> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Not signed in' }, 401);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return json({ error: 'Not signed in' }, 401);
  const userId = auth.user.id;

  const { kind, podId, image, consent } = body;
  if (kind !== 'avatar' && kind !== 'banner') return json({ error: 'Unknown photo' }, 400);
  if (kind === 'banner' && typeof podId !== 'string') return json({ error: 'Unknown pod' }, 400);
  if (consent !== true) return json({ error: 'Agree to the photo check first.' }, 400);

  let photo = null;
  try {
    photo = typeof image === 'string' ? cleanJpeg(decodeBase64(image)) : null;
  } catch {
    // Not base64; handled below.
  }
  if (!photo || !fitsRules(kind, photo)) {
    return json({ error: 'That photo couldn’t be read. Try a different one.' }, 400);
  }

  // Its own key on purpose: ANTHROPIC_API_KEY would also turn on Claude for pod
  // suggestions, which the privacy policy says we don't do yet.
  const apiKey = Deno.env.get('PHOTO_CHECK_API_KEY');
  if (!apiKey) {
    console.error('photos: PHOTO_CHECK_API_KEY is not set');
    return json({ error: 'Photos aren’t available yet. Please try again later.' }, 503);
  }

  const admin = adminClient();
  const { data: checkId, error: beginError } = await admin.rpc('begin_photo_upload', {
    p_user_id: userId,
    p_kind: kind,
    p_pod_id: kind === 'banner' ? podId : null,
  });
  // P0001 is our own raise exception: written for the student.
  if (beginError) {
    if (beginError.code === 'P0001') return json({ error: beginError.message }, 403);
    console.error('photos: begin failed', beginError.message);
    return json({ error: TRY_LATER }, 500);
  }

  const verdict = await check(apiKey, kind, photo.bytes);
  if (verdict.result === 'unknown') return json({ error: TRY_LATER }, 503);
  if (verdict.result === 'refused') {
    const { error } = await admin.rpc('refuse_photo_upload', {
      p_check_id: checkId,
      p_reason: verdict.reason,
    });
    if (error) console.error('photos: could not record the refusal', error.message);
    return json({ error: 'That photo isn’t allowed on Pods. Try a different one.' }, 422);
  }

  // A new name every time: the CDN and phones keep the old file for a day.
  const path = `${kind === 'avatar' ? userId : podId}/${crypto.randomUUID()}.jpg`;
  const files = admin.storage.from(PHOTO_RULES[kind].bucket);
  const { error: storeError } = await files.upload(path, photo.bytes, {
    contentType: 'image/jpeg',
    cacheControl: '86400',
    upsert: false,
  });
  if (storeError) {
    console.error('photos: could not store the photo', storeError.message);
    return json({ error: 'Your photo couldn’t be saved. Please try again.' }, 500);
  }

  const { error: finishError } = await admin.rpc('finish_photo_upload', {
    p_check_id: checkId,
    p_path: path,
  });
  if (finishError) {
    console.error('photos: finish failed', finishError.message);
    const { error } = await files.remove([path]);
    if (error) console.error('photos: left an unused file', path, error.message);
    return finishError.code === 'P0001'
      ? json({ error: finishError.message }, 403)
      : json({ error: 'Your photo couldn’t be saved. Please try again.' }, 500);
  }
  return json({ path });
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) {
    return json({ error: 'That photo is too large.' }, 413);
  }
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: 'That photo is too large.' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') return json({ error: 'Bad request' }, 400);
  const fields = body as Record<string, unknown>;

  if (fields.action === 'sweep') {
    const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
    if (!secret || !sameSecret(req.headers.get('x-push-secret') ?? '', secret)) {
      return json({ error: 'Unauthorized' }, 401);
    }
    return sweep(adminClient());
  }
  return upload(req, fields);
}
