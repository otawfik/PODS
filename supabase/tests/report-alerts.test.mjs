// Report alerts: each new report queues one push for the moderators. It says
// what kind of thing was reported and why, never who or what was written.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

/** @type {Awaited<ReturnType<typeof createTestDb>>} */
let t;
const omar = '00000000-0000-0000-0000-0000000000c1';
const cj = '00000000-0000-0000-0000-0000000000c2';
const ana = '00000000-0000-0000-0000-0000000000c3';
const ben = '00000000-0000-0000-0000-0000000000c4';

before(async () => {
  t = await createTestDb();
  await t.signUp(omar, 'omar@bu.edu', { display_name: 'Omar' });
  await t.signUp(cj, 'cj@bu.edu', { display_name: 'CJ' });
  await t.signUp(ana, 'ana@bu.edu', { display_name: 'Ana' });
  await t.signUp(ben, 'ben@bu.edu', { display_name: 'Ben' });
});
after(() => t.db.close());
beforeEach(async () => {
  await t.db.exec('delete from public.reports; delete from public.notification_outbox; delete from public.moderators;');
});

const moderators = (...ids) =>
  Promise.all(ids.map((id) => t.db.query('insert into public.moderators (profile_id) values ($1)', [id])));
const report = (by, about, reason = 'harassment') =>
  t.asUser(by, () =>
    t.db.query(`select public.report_content('user', $1, $2, 'Ben keeps messaging me')`, [about, reason]),
  );
const alerts = async () =>
  (await t.db.query(`select * from public.notification_outbox where type = 'report_filed'`)).rows;

test('a report alerts every moderator, without names or words', async () => {
  await moderators(omar, cj);
  await report(ana, ben);
  const [alert, ...more] = await alerts();
  assert.equal(more.length, 0);
  assert.deepEqual([...alert.recipient_ids].sort(), [omar, cj]);
  assert.deepEqual(alert.payload, { targetType: 'user', reason: 'harassment' });
  assert.equal(alert.actor_id, null);
});

test('reporting the same thing twice alerts once', async () => {
  await moderators(omar);
  await report(ana, ben);
  await report(ana, ben);
  assert.equal((await alerts()).length, 1);
});

test('one person reporting many things sends at most 5 alerts an hour, and every report is saved', async () => {
  await moderators(omar);
  const pods = [];
  for (let i = 0; i < 7; i++) {
    pods.push(
      (await t.asUser(ben, () =>
        t.one(`select public.create_pod($1, '', 'Social', 'public', null) as id`, [`Pod ${i}`]),
      )).id,
    );
  }
  const reportPod = (by, id) =>
    t.asUser(by, () => t.db.query(`select public.report_content('pod', $1, 'spam', '')`, [id]));
  for (const id of pods) await reportPod(ana, id);
  assert.equal((await alerts()).length, 5);
  assert.equal((await t.one('select count(*)::int as n from public.reports')).n, 7);

  // Someone else's report still gets through, and so does hers an hour later.
  await reportPod(cj, pods[0]);
  assert.equal((await alerts()).length, 6);
  await t.db.exec(`update public.reports set created_at = created_at - interval '61 minutes'`);
  await report(ana, ben);
  assert.equal((await alerts()).length, 7);
});

test('a moderator who is reported is left out, unless nobody else is there', async () => {
  await moderators(omar, cj);
  await report(ana, cj);
  assert.deepEqual((await alerts())[0].recipient_ids, [omar]);

  await t.db.exec('delete from public.notification_outbox; delete from public.moderators;');
  await moderators(cj);
  await report(ben, cj);
  assert.deepEqual((await alerts())[0].recipient_ids, [cj]);
});

test('with no moderators the report is still saved', async () => {
  await report(ana, ben);
  assert.equal((await alerts()).length, 0);
  assert.equal((await t.one('select count(*)::int as n from public.reports')).n, 1);
});

test('students cannot see or change who the moderators are', async () => {
  await moderators(omar);
  for (const sql of [
    'select * from public.moderators',
    `insert into public.moderators (profile_id) values ('${ana}')`,
    'delete from public.moderators',
  ]) {
    await assert.rejects(t.asUser(ana, () => t.db.query(sql)), /permission denied/);
  }
  await assert.rejects(
    t.asUser(ana, () => t.db.query('select public.enqueue_report_alert()')),
    /permission denied/,
  );
});

test('deleting an account also removes it from the moderators', async () => {
  await moderators(ben);
  await t.db.query('delete from public.profiles where id = $1', [ben]);
  assert.equal((await t.one('select count(*)::int as n from public.moderators')).n, 0);
});
