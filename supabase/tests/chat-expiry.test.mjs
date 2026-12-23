// Activity chats lock at expiry, stay readable for 24 hours, then are deleted.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

const ana = '00000000-0000-0000-0000-0000000000a1';
const ben = '00000000-0000-0000-0000-0000000000b2';
let t, podId;

const as = async (uid, sql, params = []) => {
  await t.db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false)`);
  try {
    return (await t.db.query(sql, params)).rows;
  } finally {
    await t.db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false)`);
  }
};
const say = (uid, actId, text) =>
  as(uid, `insert into public.messages (activity_id, sender_id, message) values ($1, $2, $3)`, [actId, uid, text]);
const read = (uid, actId) => as(uid, `select message from public.messages where activity_id = $1`, [actId]);
const setExpiry = (actId, ago) =>
  t.db.query(`update public.activities set expires_at = now() - $2::interval where id = $1`, [actId, ago]);
const newActivity = async () =>
  (
    await as(
      ana,
      `select public.create_activity($1, 'Ana', 'Lunch', 'Food', '{}', now() - interval '3 days',
        now() + interval '1 hour', 4, 'pod', true) as id`,
      [podId],
    )
  )[0].id;

before(async () => {
  t = await createTestDb();
  await t.signUp(ana, 'ana@bu.edu');
  await t.signUp(ben, 'ben@bu.edu');
  podId = (await as(ana, `select public.create_pod('Food', '', 'Food', 'public', null) as id`))[0].id;
});
after(() => t.db.close());

test('at expiry the chat is locked but still readable', async () => {
  const act = await newActivity();
  await say(ana, act, 'see you there');
  await setExpiry(act, '1 minute');
  // Locked by the clock, even before the job marks the activity expired.
  await assert.rejects(say(ana, act, 'too late'), /row-level security/);
  await t.db.query(`select public.expire_due_activities()`);
  await t.db.query(`select public.purge_expired_chats()`);
  await assert.rejects(say(ana, act, 'too late'), /row-level security/);
  assert.equal((await read(ana, act)).length, 1);
});

test('messages survive 23 hours and are deleted after 24; pod and live chats are kept', async () => {
  const [recent, old, live] = [await newActivity(), await newActivity(), await newActivity()];
  for (const act of [recent, old, live]) await say(ana, act, 'hello');
  await as(ana, `insert into public.messages (pod_id, sender_id, message) values ($1, $2, 'pod chat')`, [podId, ana]);
  await setExpiry(recent, '23 hours');
  await setExpiry(old, '25 hours');
  await t.db.query(`select public.purge_expired_chats()`);
  assert.equal((await read(ana, recent)).length, 1);
  assert.equal((await read(ana, old)).length, 0);
  assert.equal((await read(ana, live)).length, 1);
  assert.equal((await as(ana, `select 1 from public.messages where pod_id = $1`, [podId])).length, 1);
});

test('someone who joins the pod later cannot read earlier activity chats', async () => {
  const [ended, live] = [await newActivity(), await newActivity()];
  await say(ana, ended, 'before ben');
  await say(ana, live, 'before ben');
  await setExpiry(ended, '1 hour');
  await as(ben, `select public.join_pod($1)`, [podId]);
  // Ben is in the pod and sees the activities, but neither chat.
  assert.equal((await as(ben, `select 1 from public.activities where id = any ($1)`, [[ended, live]])).length, 2);
  assert.equal((await read(ben, ended)).length, 0);
  assert.equal((await read(ben, live)).length, 0);
});

test('app users cannot run the purge', () =>
  assert.rejects(as(ana, `select public.purge_expired_chats()`), /permission denied/));
