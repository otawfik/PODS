// Share links: public.share_preview is the one thing someone without an
// account can read, so these tests pin down exactly what it gives away.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

/** @type {Awaited<ReturnType<typeof createTestDb>>} */
let t;
const omar = '00000000-0000-0000-0000-0000000000e1';
const NOBODY = '00000000-0000-0000-0000-0000000000ee';
let open, secret, code, campusPlan, podPlan;

const id = (sql, params) => t.asUser(omar, async () => (await t.one(sql, params)).id);
const pod = (name, visibility) =>
  id(`select public.create_pod($1, 'All levels', 'Sports', $2, null) as id`, [name, visibility]);
const plan = (podId, title, visibility) =>
  id(
    `select public.create_activity($1, 'Omar', $2, 'Sports', '{}', now() + interval '1 hour',
       now() + interval '3 hours', 5, $3, true) as id`,
    [podId, title, visibility],
  );
/** What a visitor with no account gets. */
const preview = (kind, target, c = null) =>
  t.asRole('anon', null, async () =>
    (await t.one('select public.share_preview($1, $2, $3) as p', [kind, target, c])).p,
  );

before(async () => {
  t = await createTestDb();
  await t.signUp(omar, 'omar@bu.edu', { display_name: 'Omar' });
  open = await pod('Pickup', 'public');
  secret = await pod('Secret run club', 'private');
  code = (await t.one('select invite_code from public.pods where id = $1', [secret])).invite_code;
  campusPlan = await plan(open, '3v3 tonight', 'university');
  podPlan = await plan(open, 'Team dinner', 'pod');
  await t.db.query(
    `update public.activities set location_name = 'FitRec', location_lat = 42.35, location_lng = -71.11
      where id = $1`,
    [campusPlan],
  );
});
after(() => t.db.close());

test('a campus-wide plan shows its title, time and open spots, and nothing else', async () => {
  const p = await preview('plan', campusPlan);
  assert.deepEqual(Object.keys(p).sort(), ['category', 'endsAt', 'pod', 'spotsLeft', 'startsAt', 'title']);
  assert.equal(p.title, '3v3 tonight');
  assert.equal(p.pod, 'Pickup');
  assert.equal(p.spotsLeft, 4);
  assert.doesNotMatch(JSON.stringify(p), /FitRec|42\.35|Omar/);
});

test('a plan for pod members only says nothing', async () => {
  assert.equal(await preview('plan', podPlan), null);
});

test('a campus-wide plan in a private pod leaves the pod out', async () => {
  const hidden = await plan(secret, 'Open run', 'university');
  const p = await preview('plan', hidden);
  assert.equal(p.title, 'Open run');
  assert.equal(p.pod, null);
});

test('a plan that is over says nothing', async () => {
  const old = await plan(open, 'Yesterday', 'university');
  await t.db.query(`update public.activities set expires_at = now() - interval '1 minute' where id = $1`, [old]);
  assert.equal(await preview('plan', old), null);
});

test('a public pod shows its name and size', async () => {
  const p = await preview('pod', open);
  assert.deepEqual(p, { name: 'Pickup', description: 'All levels', category: 'Sports', members: 1 });
});

test('a private pod needs its own invite code', async () => {
  assert.equal(await preview('pod', secret), null);
  assert.equal(await preview('pod', secret, 'WRONG1'), null);
  assert.equal((await preview('pod', secret, code.toLowerCase())).name, 'Secret run club');
  // A right code for another pod is not a way in.
  assert.equal(await preview('pod', NOBODY, code), null);
});

test('unknown kinds and ids say nothing', async () => {
  assert.equal(await preview('user', omar), null);
  assert.equal(await preview('plan', NOBODY), null);
  assert.equal(await preview('pod', null), null);
});

test('visitors still cannot read the tables', async () => {
  for (const table of ['pods', 'activities', 'profiles']) {
    const rows = await t
      .asRole('anon', null, () => t.db.query(`select * from public.${table}`))
      .then((r) => r.rows, () => []);
    assert.equal(rows.length, 0, table);
  }
});
