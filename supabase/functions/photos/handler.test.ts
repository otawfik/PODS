// Runs the real handler with `fetch` stubbed, so the Supabase and Anthropic
// SDK calls are exercised end to end without any network.
//
//   cd supabase/functions && deno test --allow-env

import assert from 'node:assert/strict';
import { handler } from './handler.ts';
import { AVATAR_JPEG, BANNER_JPEG } from '../_shared/testing/jpegs.ts';

const URL_ = 'https://test.supabase.co';
const USER = '00000000-0000-0000-0000-00000000000a';
const POD = '00000000-0000-0000-0000-0000000000b0';

interface World {
  steps: string[];
  verdict: unknown;
  stopReason: string;
  claudeStatus: number;
  beginError?: string;
  finishError?: string;
  stored: { path: string; body: string; cache: string | null }[];
  removed: string[];
  queue: { id: number; bucket: string; path: string }[];
  removeStatus: number;
}

const newWorld = (over: Partial<World> = {}): World => ({
  steps: [],
  verdict: { allowed: true, reason: 'none' },
  stopReason: 'end_turn',
  claudeStatus: 200,
  stored: [],
  removed: [],
  queue: [],
  removeStatus: 200,
  ...over,
});

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function install(world: World): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const at = `${req.method} ${url.pathname}`;
    if (url.origin === 'https://api.anthropic.com' && url.pathname === '/v1/messages') {
      world.steps.push('claude');
      if (world.claudeStatus !== 200) {
        return reply({ type: 'error', error: { type: 'x', message: 'x' } }, world.claudeStatus);
      }
      const sent = await req.json();
      assert.equal(sent.messages[0].content[0].source.type, 'base64');
      return reply({
        id: 'msg',
        type: 'message',
        role: 'assistant',
        model: sent.model,
        stop_reason: world.stopReason,
        content: [
          { type: 'thinking', thinking: '', signature: 's' },
          { type: 'text', text: JSON.stringify(world.verdict) },
        ],
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    }
    if (url.origin !== URL_) throw new Error(`Unexpected fetch in test: ${req.url}`);
    if (at === 'GET /auth/v1/user') {
      return req.headers.get('authorization') === 'Bearer good'
        ? reply({ id: USER, aud: 'authenticated' })
        : reply({ msg: 'invalid JWT' }, 401);
    }
    // Everything else must use the service key.
    assert.equal(req.headers.get('apikey') ?? req.headers.get('authorization'), 'service-key');
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const name = url.pathname.split('/').pop()!;
      world.steps.push(name);
      const problem =
        name === 'begin_photo_upload'
          ? world.beginError
          : name === 'finish_photo_upload'
            ? world.finishError
            : undefined;
      if (problem) return reply({ code: 'P0001', message: problem }, 400);
      return reply(name === 'begin_photo_upload' ? 'check-1' : null);
    }
    if (req.method === 'POST' && url.pathname.startsWith('/storage/v1/object/')) {
      world.steps.push('store');
      world.stored.push({
        path: url.pathname.replace('/storage/v1/object/', ''),
        body: new TextDecoder('latin1').decode(await req.arrayBuffer()),
        cache: req.headers.get('cache-control'),
      });
      return reply({ Key: 'x', Id: 'x' });
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/storage/v1/object/')) {
      const { prefixes } = await req.json();
      const bucket = url.pathname.split('/').pop();
      if (world.removeStatus !== 200) return reply({ message: 'down' }, world.removeStatus);
      world.removed.push(...prefixes.map((p: string) => `${bucket}/${p}`));
      return reply([]);
    }
    if (at === 'GET /rest/v1/photo_removals') return reply(world.queue);
    if (at === 'DELETE /rest/v1/photo_removals') {
      world.steps.push(`clear ${url.searchParams.get('id')}`);
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected fetch in test: ${req.method} ${req.url}`);
  };
  return () => {
    globalThis.fetch = original;
  };
}

async function call(
  world: World,
  body: unknown,
  {
    token = 'good',
    secret,
    key = 'sk-test',
  }: { token?: string; secret?: string; key?: string } = {},
) {
  Deno.env.set('SUPABASE_URL', URL_);
  Deno.env.set('SUPABASE_ANON_KEY', 'anon-key');
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-key');
  Deno.env.set('PUSH_WEBHOOK_SECRET', 'push-secret');
  if (key) Deno.env.set('PHOTO_CHECK_API_KEY', key);
  else Deno.env.delete('PHOTO_CHECK_API_KEY');
  const restore = install(world);
  try {
    const res = await handler(
      new Request('https://fn/photos', {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(secret ? { 'x-push-secret': secret } : {}),
        },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
    );
    return { status: res.status, body: await res.json() };
  } finally {
    restore();
  }
}

const AVATAR = { kind: 'avatar', image: AVATAR_JPEG, consent: true };
const BANNER = { kind: 'banner', podId: POD, image: BANNER_JPEG, consent: true };
// The SDK clients keep timers/connections the default sanitizers flag.
const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test('a good photo: checked, stored without its location, then used', opts, async () => {
  const world = newWorld();
  const res = await call(world, AVATAR);
  assert.equal(res.status, 200);
  assert.deepEqual(world.steps, ['begin_photo_upload', 'claude', 'store', 'finish_photo_upload']);
  assert.match(res.body.path, new RegExp(`^${USER}/[0-9a-f-]{36}\\.jpg$`));
  assert.equal(world.stored[0].path, `avatars/${res.body.path}`);
  assert.doesNotMatch(world.stored[0].body, /Exif|SecretCam/);
});

Deno.test('a banner goes in the pod’s folder', opts, async () => {
  const world = newWorld();
  const res = await call(world, BANNER);
  assert.equal(res.status, 200);
  assert.match(world.stored[0].path, new RegExp(`^banners/${POD}/`));
});

Deno.test('a refused photo is never stored', opts, async () => {
  const world = newWorld({ verdict: { allowed: false, reason: 'sexual' } });
  const res = await call(world, AVATAR);
  assert.equal(res.status, 422);
  assert.deepEqual(world.steps, ['begin_photo_upload', 'claude', 'refuse_photo_upload']);
});

Deno.test('no clear answer, no photo', opts, async () => {
  for (const over of [
    { claudeStatus: 400 },
    { stopReason: 'max_tokens' },
    { verdict: 'yes' },
  ] as Partial<World>[]) {
    const world = newWorld(over);
    const res = await call(world, AVATAR);
    assert.equal(res.status, 503, JSON.stringify(over));
    assert.ok(!world.steps.includes('store'));
  }
});

Deno.test('without an API key photos are off, not unchecked', opts, async () => {
  const world = newWorld();
  const res = await call(world, AVATAR, { key: '' });
  assert.equal(res.status, 503);
  assert.deepEqual(world.steps, []);
});

Deno.test('turned away before anything runs', opts, async () => {
  const cases: [unknown, number, { token?: string }?][] = [
    [AVATAR, 401, { token: '' }],
    [AVATAR, 401, { token: 'forged' }],
    [{ ...AVATAR, consent: false }, 400],
    [{ ...AVATAR, kind: 'poster' }, 400],
    [{ ...BANNER, podId: undefined }, 400],
    [{ ...AVATAR, image: 'not base64!' }, 400],
    [{ ...AVATAR, image: btoa('<svg/>') }, 400],
    [{ ...AVATAR, image: BANNER_JPEG }, 400],
    ['nonsense', 400],
    ['x'.repeat(1_600_000), 413],
  ];
  for (const [body, status, options] of cases) {
    const world = newWorld();
    assert.equal((await call(world, body, options)).status, status);
    assert.deepEqual(world.steps, []);
  }
});

Deno.test('the database’s own refusals reach the student', opts, async () => {
  const world = newWorld({ beginError: 'Only pod admins can change the banner' });
  const res = await call(world, BANNER);
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'Only pod admins can change the banner');
  assert.deepEqual(world.steps, ['begin_photo_upload']);
});

Deno.test('if it can’t be used after all, the file is removed again', opts, async () => {
  const world = newWorld({ finishError: 'Only pod admins can change the banner' });
  const res = await call(world, BANNER);
  assert.equal(res.status, 403);
  assert.deepEqual(world.removed, [world.stored[0].path]);
});

Deno.test('sweep: needs the secret, deletes files, clears the queue', opts, async () => {
  const queue = [
    { id: 1, bucket: 'avatars', path: `${USER}/a.jpg` },
    { id: 2, bucket: 'banners', path: `${POD}/b.jpg` },
  ];
  const denied = newWorld({ queue });
  assert.equal((await call(denied, { action: 'sweep' }, { secret: 'wrong' })).status, 401);
  assert.equal((await call(denied, { action: 'sweep' })).status, 401);
  assert.deepEqual(denied.removed, []);

  const world = newWorld({ queue });
  const res = await call(world, { action: 'sweep' }, { secret: 'push-secret', token: '' });
  assert.deepEqual(res.body, { removed: 2 });
  assert.deepEqual(world.removed, [`avatars/${USER}/a.jpg`, `banners/${POD}/b.jpg`]);
  assert.deepEqual(world.steps, ['clear in.(1)', 'clear in.(2)']);

  const down = newWorld({ queue, removeStatus: 500 });
  const kept = await call(down, { action: 'sweep' }, { secret: 'push-secret', token: '' });
  assert.deepEqual(kept.body, { removed: 0 });
  assert.deepEqual(down.steps, []);
});
