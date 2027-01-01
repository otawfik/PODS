// Weekly plans: when one ends, next week's is posted by itself.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

/** @type {Awaited<ReturnType<typeof createTestDb>>} */
let t;
const host = '00000000-0000-0000-0000-000000000101';
const ana = '00000000-0000-0000-0000-000000000102';
const NY = 'America/New_York';
let pod;

before(async () => {
  t = await createTestDb();
  await t.signUp(host, 'host@bu.edu', { display_name: 'Hana' });
  await t.signUp(ana, 'ana@bu.edu', { display_name: 'Ana' });
});
after(() => t.db.close());
beforeEach(async () => {
  await t.db.exec('delete from public.pods');
  pod = await t.asUser(host, async () =>
    (await t.one(`select public.create_pod('Run club', '', 'Sports', 'public', null) as id`)).id,
  );
  await t.asUser(ana, () => t.db.query('select public.join_pod($1)', [pod]));
});

const repeat = (by, id, zone = NY) =>
  t.asUser(by, () => t.db.query('select public.set_activity_repeat($1, $2)', [id, zone]));
async function plan({ weekly = true } = {}) {
  const id = await t.asUser(host, async () =>
    (await t.one(
      `select public.create_activity($1, 'Hana', 'Sunday 5k', 'Sports', '{outdoors}',
         now() + interval '1 hour', now() + interval '3 hours', 8, 'university', true,
         'Esplanade', null, 42.35, -71.08) as id`,
      [pod],
    )).id,
  );
  if (weekly) await repeat(host, id);
  return id;
}
const join = (id) => t.asUser(ana, () => t.db.query('select public.request_join_activity($1)', [id]));
/** Move a plan into the past (or to `start`) and run the job that ends plans. */
async function end(id, start = null) {
  await t.db.query(
    `update public.activities
        set start_time = coalesce($2::timestamptz, now() - interval '2 hours 1 minute'),
            expires_at = coalesce($2::timestamptz, now() - interval '2 hours 1 minute') + interval '2 hours'
      where id = $1`,
    [id, start],
  );
  await t.db.query('select public.expire_due_activities()');
}
const active = async () =>
  (await t.db.query(`select * from public.activities where status = 'active'`)).rows;

test('next week has the same details, with only the host in it', async () => {
  const id = await plan();
  await join(id);
  await end(id);
  const [next, ...more] = await active();
  assert.equal(more.length, 0);
  const old = await t.one('select * from public.activities where id = $1', [id]);
  for (const key of ['title', 'category', 'tags', 'max_participants', 'visibility', 'university',
    'auto_approve', 'host_id', 'host_name', 'location_name', 'location_lat', 'repeat_time_zone']) {
    assert.deepEqual(next[key], old[key], key);
  }
  assert.deepEqual(next.participants, [host]);
  assert.equal(next.current_participants, 1);
  assert.equal(next.expires_at - next.start_time, old.expires_at - old.start_time);
  assert.ok(next.start_time > new Date());
});

test('it keeps its local time when the clocks change', async () => {
  const at = async (start) =>
    (await t.one('select public._next_weekly_start($1, $2, $3) as s', [start, NY, start])).s.toISOString();
  // 7 pm in Boston on both sides of March 14 and November 7, 2027.
  assert.equal(await at('2027-03-08T00:00:00Z'), '2027-03-14T23:00:00.000Z');
  assert.equal(await at('2027-11-03T23:00:00Z'), '2027-11-11T00:00:00.000Z');
});

test('if the job was down for weeks, the next one is still in the future, on the same weekday', async () => {
  const s = (await t.one(
    `select public._next_weekly_start('2027-01-03T15:00:00Z', $1, '2027-01-25T12:00:00Z') as s`, [NY])).s;
  assert.equal(s.toISOString(), '2027-01-31T15:00:00.000Z');
});

test('a plan that does not repeat, was switched off or was deleted does not come back', async () => {
  await end(await plan({ weekly: false }));
  const off = await plan();
  await repeat(host, off, null);
  await end(off);
  const gone = await plan();
  await t.asUser(host, () => t.db.query('select public.delete_activity($1)', [gone]));
  await t.db.query('select public.expire_due_activities()');
  assert.equal((await active()).length, 0);
});

test('it stops after three weeks in a row with nobody else', async () => {
  await plan();
  for (const expected of [1, 1, 0]) {
    await end((await active())[0].id);
    assert.equal((await active()).length, expected);
  }
});

test('one person joining starts the three weeks again', async () => {
  await plan();
  await end((await active())[0].id);
  await end((await active())[0].id);
  await join((await active())[0].id);
  await end((await active())[0].id);
  assert.equal((await active())[0].repeat_quiet_weeks, 0);
});

test('it stops when the host has left the pod', async () => {
  const id = await plan();
  await t.db.query(`update public.pods set members = array_remove(members, $2) where id = $1`, [pod, host]);
  await end(id);
  assert.equal((await active()).length, 0);
});

test('opening an old plan posts next week once, not twice', async () => {
  const id = await plan();
  await t.db.query(
    `update public.activities set start_time = now() - interval '3 hours', expires_at = now() - interval '1 hour' where id = $1`, [id]);
  await t.asUser(ana, () => t.db.query('select public.expire_activity_if_needed($1)', [id]));
  await t.db.query('select public.expire_due_activities()');
  assert.equal((await active()).length, 1);
});

test('only the host can change it, and only to a real time zone', async () => {
  const id = await plan({ weekly: false });
  await assert.rejects(repeat(ana, id), /Only the host/);
  await assert.rejects(repeat(host, id, 'Mars/Base'), /time zone/i);
  await end(id);
  await assert.rejects(repeat(host, id), /over/);
});
