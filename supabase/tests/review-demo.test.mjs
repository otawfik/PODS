// supabase/review-demo.sql runs on the live project, so the important part is
// what it must NOT do: show demo content to real students or touch their data.
//
// Run: npm run test:db

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTestDb } from './helpers.mjs';

const demoSql = readFileSync(new URL('../review-demo.sql', import.meta.url), 'utf8');
const student = '00000000-0000-0000-0000-0000000000f1';
const reviewer = '00000000-0000-0000-0000-0000000000f2';

let db, signUp, asUser, one, realPod;
const count = async (sql) => (await one(`select count(*)::int as c from ${sql}`)).c;

before(async () => {
  ({ db, signUp, asUser, one } = await createTestDb());
  // Columns the real auth.users has and the test stub leaves out.
  await db.exec(`alter table auth.users
    add column instance_id uuid, add column aud text, add column role text,
    add column raw_app_meta_data jsonb, add column confirmation_token text,
    add column recovery_token text, add column email_change text,
    add column email_change_token_new text`);
  await signUp(student, 'riley@bu.edu', { display_name: 'Riley' });
  realPod = await asUser(
    student,
    async () =>
      (await one(`select public.create_pod('Real pod', '', 'Other', 'public', null) as id`)).id,
  );
  await db.exec(demoSql); // step 1: before the reviewer exists
  await signUp(reviewer, 'review@podsapp.app');
  await db.exec(demoSql); // step 3
});

after(async () => {
  await db?.close();
});

test('the reviewer email may sign up; other non-.edu addresses still may not', async () => {
  const allowed = async (email) =>
    (await one(`select public.is_allowed_signup_email('${email}') as ok`)).ok;
  assert.equal(await allowed('review@podsapp.app'), true);
  assert.equal(await allowed('someone@podsapp.app'), false);
  assert.equal(await allowed('someone@gmail.com'), false);
});

test('a real student sees no demo pods, activities or chat', async () => {
  await asUser(student, async () => {
    assert.deepEqual((await db.query(`select id from public.pods`)).rows, [{ id: realPod }]);
    assert.equal(await count('public.activities'), 0);
    assert.equal(await count('public.messages'), 0);
  });
});

test('the reviewer has pods, activities and a live chat', async () => {
  const me = await one(
    `select university, display_name, pods_joined from public.profiles where id = '${reviewer}'`,
  );
  assert.equal(me.university, 'Demo University');
  assert.equal(me.display_name, 'Alex Reviewer');
  assert.equal(me.pods_joined.length, 2);
  await asUser(reviewer, async () => {
    assert.equal(await count('public.activities'), 6);
    assert.equal(await count('public.messages where activity_id is not null'), 3);
  });
});

test('the reviewer can join by code, and gets straight into an auto-approve activity', async () => {
  await asUser(reviewer, () => db.query(`select public.join_pod_with_code('demofd')`));
  const a = await one(`select id from public.activities where title = 'Weekend basketball run'`);
  await asUser(reviewer, () => db.query(`select public.request_join_activity($1)`, [a.id]));
  const row = await one(
    `select '${reviewer}'::uuid = any (participants) as joined from public.activities where id = '${a.id}'`,
  );
  assert.equal(row.joined, true);
});

test('re-running resets the demo and leaves real data alone', async () => {
  await db.exec(demoSql);
  assert.equal(await count(`public.pods`), 4);
  assert.equal(await count(`auth.users`), 7);
  const pods = async (id) =>
    (await one(`select pods_joined from public.profiles where id = '${id}'`)).pods_joined;
  assert.deepEqual(await pods(student), [realPod]);
  assert.equal((await pods(reviewer)).length, 2);
});
