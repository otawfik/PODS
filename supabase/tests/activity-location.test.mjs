// Activity location tests (migration 20261208000000_activity_location.sql):
// create_activity stores an optional pin, rejects half or out-of-range
// coordinates, drops an address that has no pin, and the location columns
// stay behind the existing activity RLS. Run with the other database tests:
// npm run test:db

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

/** @type {Awaited<ReturnType<typeof createTestDb>>} */
let t;

const ids = {
  host: '00000000-0000-0000-0000-0000000000c1', // BU, owns the pod
  outsider: '00000000-0000-0000-0000-0000000000c2', // BU, not in the pod
};
let podId;

// The ten original arguments, then the four optional location arguments.
const CREATE = `select public.create_activity($1, 'Host', $2, 'Study', '{}',
  now() + interval '1 hour', now() + interval '3 hours', 6, 'pod', false
  %LOCATION%) as id`;
const create = (uid, title, location = '', params = []) =>
  t.asUser(
    uid,
    async () => (await t.one(CREATE.replace('%LOCATION%', location), [podId, title, ...params])).id,
  );

before(async () => {
  t = await createTestDb();
  await t.signUp(ids.host, 'host@bu.edu');
  await t.signUp(ids.outsider, 'outsider@bu.edu');
  podId = await t.asUser(
    ids.host,
    async () =>
      (await t.one(`select public.create_pod('CS 332', '', 'Study', 'public', null) as id`)).id,
  );
});

after(async () => {
  await t?.db.close();
});

test('an activity can be created without a location (old ten-argument call)', async () => {
  const id = await create(ids.host, 'No place');
  const row = await t.one(
    `select location_name, location_address, location_lat, location_lng from public.activities where id = $1`,
    [id],
  );
  assert.deepEqual(row, {
    location_name: null,
    location_address: null,
    location_lat: null,
    location_lng: null,
  });
});

test('the pin is stored and the label is trimmed', async () => {
  const id = await create(ids.host, 'PS3 session', `, $3, $4, $5, $6`, [
    '  Mugar Library  ',
    '771 Commonwealth Ave, Boston',
    42.351,
    -71.108,
  ]);
  const row = await t.one(
    `select location_name, location_address, location_lat, location_lng from public.activities where id = $1`,
    [id],
  );
  assert.equal(row.location_name, 'Mugar Library');
  assert.equal(row.location_address, '771 Commonwealth Ave, Boston');
  assert.equal(row.location_lat, 42.351);
  assert.equal(row.location_lng, -71.108);
});

test('half a coordinate pair is rejected', async () => {
  await assert.rejects(
    create(ids.host, 'Bad', `, 'x', null, 42.0::double precision, null::double precision`),
    /both latitude and longitude/,
  );
});

test('out-of-range coordinates are rejected', async () => {
  await assert.rejects(
    create(ids.host, 'Bad', `, 'x', null, 95.0::double precision, 10.0::double precision`),
    /activities_location_coords_check/,
  );
});

test('an address without a pin is dropped, the label is kept', async () => {
  const id = await create(
    ids.host,
    'Online',
    `, 'Discord', 'some address', null::double precision, null::double precision`,
  );
  const row = await t.one(
    `select location_name, location_address from public.activities where id = $1`,
    [id],
  );
  assert.equal(row.location_name, 'Discord');
  assert.equal(row.location_address, null);
});

test('pod-only activity locations stay hidden from non-members', async () => {
  await create(
    ids.host,
    'Hidden',
    `, 'Mugar', null, 42.351::double precision, -71.108::double precision`,
  );
  const seen = await t.asUser(ids.outsider, () =>
    t.db.query(`select location_lat from public.activities where title = 'Hidden'`),
  );
  assert.equal(seen.rows.length, 0);
});

test('anonymous callers cannot create activities with or without a location', async () => {
  await assert.rejects(
    t.asRole('anon', null, () =>
      t.db.query(
        CREATE.replace('%LOCATION%', `, 'x', null, 1.0::double precision, 1.0::double precision`),
        [podId, 'Anon'],
      ),
    ),
    /permission denied/,
  );
});
