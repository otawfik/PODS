// Plan reminders: about an hour before a plan starts, one push to the people
// going and one to the host.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

/** @type {Awaited<ReturnType<typeof createTestDb>>} */
let t;
const host = '00000000-0000-0000-0000-0000000000f1';
const ana = '00000000-0000-0000-0000-0000000000f2';
const ben = '00000000-0000-0000-0000-0000000000f3';
let pod;

before(async () => {
  t = await createTestDb();
  await t.signUp(host, 'host@bu.edu', { display_name: 'Hana' });
  await t.signUp(ana, 'ana@bu.edu', { display_name: 'Ana' });
  await t.signUp(ben, 'ben@bu.edu', { display_name: 'Ben' });
  pod = await t.asUser(host, async () =>
    (await t.one(`select public.create_pod('Library', '', 'Study', 'public', null) as id`)).id,
  );
});
after(() => t.db.close());
beforeEach(() => t.db.exec('delete from public.activities; delete from public.notification_outbox;'));

/** A plan that starts in `minutes`, posted `hoursAgo`, with `going` besides the host. */
async function plan(minutes, { going = [ana], hoursAgo = 24, autoApprove = true } = {}) {
  const id = await t.asUser(host, async () =>
    (await t.one(
      `select public.create_activity($1, 'Hana', 'Library grind', 'Study', '{}',
         now() + interval '1 day', now() + interval '2 days', 5, 'university', $2) as id`,
      [pod, autoApprove],
    )).id,
  );
  for (const uid of going) {
    await t.asUser(uid, () => t.db.query('select public.request_join_activity($1)', [id]));
  }
  await t.db.query(
    `update public.activities
        set start_time = now() + make_interval(mins => $2),
            expires_at = now() + make_interval(mins => $2 + 120),
            created_at = now() - make_interval(hours => $3)
      where id = $1`,
    [id, minutes, hoursAgo],
  );
  await t.db.exec('delete from public.notification_outbox');
  return id;
}
const run = () => t.db.query('select public.send_plan_reminders()');
const sent = async () =>
  (await t.db.query(
    `select * from public.notification_outbox where type = 'plan_reminder' order by payload ? 'going'`,
  )).rows;

test('people going and the host each get one, and only once', async () => {
  const id = await plan(55, { going: [ana, ben] });
  await run();
  await run();
  const [people, toHost, ...more] = await sent();
  assert.equal(more.length, 0);
  assert.deepEqual([...people.recipient_ids].sort(), [ana, ben]);
  assert.deepEqual(people.payload, { activityTitle: 'Library grind' });
  assert.equal(people.activity_id, id);
  assert.deepEqual(toHost.recipient_ids, [host]);
  assert.deepEqual(toHost.payload, { activityTitle: 'Library grind', going: 2 });
});

test('a host with nobody going still hears about it', async () => {
  await plan(55, { going: [] });
  await run();
  const [only, ...more] = await sent();
  assert.equal(more.length, 0);
  assert.equal(only.payload.going, 0);
});

test('someone still waiting for approval gets nothing', async () => {
  await plan(55, { autoApprove: false });
  await run();
  assert.deepEqual((await sent()).flatMap((n) => n.recipient_ids), [host]);
});

test('nothing for a plan that is too far off, about to start, over or just posted', async () => {
  await plan(61);
  await plan(20);
  await plan(-10);
  await plan(55, { hoursAgo: 1 });
  const ended = await plan(55);
  await t.db.query(`update public.activities set status = 'expired' where id = $1`, [ended]);
  await run();
  assert.equal((await sent()).length, 0);
});

test('students cannot send reminders or see who got one', async () => {
  for (const sql of ['select public.send_plan_reminders()', 'select * from public.plan_reminders']) {
    await assert.rejects(t.asUser(ana, () => t.db.query(sql)), /permission denied/);
  }
});
