// Content filter tests (migration 20261210000000_content_filter.sql): severe
// terms are blocked everywhere, profanity only in public text, common
// disguises are caught, ordinary words that contain a blocked term are not,
// sign-up never fails on a name, and app users can't read the list.
// Run with the other database tests: npm run test:db

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

/** @type {Awaited<ReturnType<typeof createTestDb>>} */
let t;

const ids = {
  host: '00000000-0000-0000-0000-0000000000d1', // BU, owns the pod
  member: '00000000-0000-0000-0000-0000000000d2', // BU, in the pod
};
let podId;

const BLOCKED = /isn't allowed on Pods/;

const createPod = (uid, name, description = '') =>
  t.asUser(
    uid,
    async () =>
      (
        await t.one(`select public.create_pod($1, $2, 'Study', 'public', null) as id`, [
          name,
          description,
        ])
      ).id,
  );

const createActivity = (uid, title, tags = []) =>
  t.asUser(
    uid,
    async () =>
      (
        await t.one(
          `select public.create_activity($1, 'Host', $2, 'Study', $3,
             now() + interval '1 hour', now() + interval '3 hours', 6, 'pod', false) as id`,
          [podId, title, tags],
        )
      ).id,
  );

const send = (uid, message) =>
  t.asUser(uid, () =>
    t.db.query(
      `insert into public.messages (pod_id, sender_id, sender_name, message) values ($1, $2, 'X', $3)`,
      [podId, uid, message],
    ),
  );

/** The term the filter finds (null if clean), checked as the database owner. */
const found = async (text, includeProfanity = true) =>
  (await t.one(`select public.find_blocked_term($1, $2) as term`, [text, includeProfanity])).term;

before(async () => {
  t = await createTestDb();
  await t.signUp(ids.host, 'host@bu.edu', { display_name: 'Host' });
  await t.signUp(ids.member, 'member@bu.edu', { display_name: 'Member Two' });
  podId = await createPod(ids.host, 'CS 332 study group');
  await t.asUser(ids.member, () => t.db.query(`select public.join_pod($1)`, [podId]));
});

after(async () => {
  await t?.db.close();
});

test('ordinary words that contain a blocked term are allowed', async () => {
  for (const text of [
    'Class assignment due Friday',
    'Scunthorpe United watch party',
    'Graduated summa cum laude',
    'Fire retardant lab',
    'Cocktail mixer at the Grape & Grain',
    'See you there as usual',
    'Assassins game on Comm Ave',
    'Spice market trip',
    'Trip to Niger and Nigeria',
    'Bass guitar jam',
    'Therapist office hours',
  ]) {
    assert.equal(await found(text), null, text);
  }
});

test('blocked terms are found, including common disguises', async () => {
  assert.equal(await found('what the fuck'), 'fuck');
  assert.equal(await found('this is fucking great'), 'fuck', 'prefix term catches longer forms');
  assert.equal(await found('FUUUUCK'), 'fuck', 'stretched letters');
  assert.equal(await found('sh1t'), 'shit', 'digits for letters');
  assert.equal(await found('@ss'), 'ass', 'symbols for letters');
  assert.equal(await found('f.u.c.k this'), 'fuck', 'dotted letters');
  assert.equal(await found('f u c k'), 'fuck', 'spaced letters');
  assert.equal(await found('just kys'), 'kys');
  assert.equal(await found('go KILL   yourself'), 'kill yourself', 'phrases across extra spaces');
  assert.equal(await found('fàggot'), 'faggot', 'accents are stripped');
});

test('profanity is checked only when asked for', async () => {
  assert.equal(await found('this is bullshit', false), null);
  assert.equal(await found('this is bullshit', true), 'bullshit');
  assert.equal(await found('you faggot', false), 'faggot', 'severe terms count either way');
});

test('pod names and descriptions reject profanity and slurs', async () => {
  await assert.rejects(createPod(ids.host, 'Shit talkers'), BLOCKED);
  await assert.rejects(createPod(ids.host, 'Chill pod', 'no fags allowed'), BLOCKED);
  const ok = await createPod(ids.host, 'Assignment help');
  assert.ok(ok);
  // Renames are checked too (the trigger fires for any writer).
  await assert.rejects(
    t.db.query(`update public.pods set name = 'Fuuuck yeah' where id = $1`, [ok]),
    BLOCKED,
  );
});

test('only changed fields are checked, so old text cannot block an edit', async () => {
  const id = await createPod(ids.host, 'Legacy pod');
  // Simulate text written before the filter existed.
  await t.db.exec(`alter table public.pods disable trigger pods_content_filter`);
  await t.db.query(`update public.pods set description = 'shit happens' where id = $1`, [id]);
  await t.db.exec(`alter table public.pods enable trigger pods_content_filter`);
  await t.db.query(`update public.pods set name = 'Legacy pod (renamed)' where id = $1`, [id]);
  const row = await t.one(`select name from public.pods where id = $1`, [id]);
  assert.equal(row.name, 'Legacy pod (renamed)');
});

test('activity titles and tags reject profanity, through the RPC', async () => {
  await assert.rejects(createActivity(ids.host, 'Bullshit study session'), BLOCKED);
  await assert.rejects(createActivity(ids.host, 'Study session', ['Evening', 'porn']), BLOCKED);
  assert.ok(await createActivity(ids.host, 'PS3 work session', ['Evening']));
});

test('the error names the field but never echoes the word', async () => {
  await assert.rejects(createActivity(ids.host, 'motherfuckers only'), (err) => {
    assert.match(err.message, /That activity title contains language that isn't allowed on Pods/);
    assert.doesNotMatch(err.message, /fuck/i);
    return true;
  });
});

test('chat allows ordinary swearing but blocks severe terms', async () => {
  await send(ids.member, 'this problem set is fucking hard');
  await assert.rejects(send(ids.member, 'kill yourself'), BLOCKED);
  await assert.rejects(send(ids.member, 'n1gg@'), BLOCKED);
  // Harassment terms are severe (migration 20261210000100), so chat blocks them too.
  await assert.rejects(send(ids.member, 'what a slut'), BLOCKED);
  const { rows } = await t.db.query(`select message from public.messages where pod_id = $1`, [
    podId,
  ]);
  assert.deepEqual(
    rows.map((r) => r.message),
    ['this problem set is fucking hard'],
  );
});

test('sign-up never fails on a blocked display name; edits are checked', async () => {
  const uid = '00000000-0000-0000-0000-0000000000d3';
  await t.signUp(uid, 'new@bu.edu', { display_name: 'Big Bitch Energy' });
  const row = await t.one(`select display_name from public.profiles where id = $1`, [uid]);
  assert.equal(row.display_name, 'Member');

  await t.asUser(uid, async () => {
    await t.db.query(`update public.profiles set bio = 'Climbing and chess' where id = $1`, [uid]);
    await assert.rejects(
      t.db.query(`update public.profiles set bio = 'no bullshit' where id = $1`, [uid]),
      BLOCKED,
    );
    await assert.rejects(
      t.db.query(`update public.profiles set interests = '{chess,porn}' where id = $1`, [uid]),
      BLOCKED,
    );
    await assert.rejects(
      t.db.query(`update public.profiles set display_name = 'Retard' where id = $1`, [uid]),
      BLOCKED,
    );
  });
});

test('app users cannot read the list or call the filter functions', async () => {
  for (const role of ['authenticated', 'anon']) {
    await assert.rejects(
      t.asRole(role, ids.member, () => t.db.query(`select term from public.blocked_terms`)),
      /permission denied/,
      role,
    );
    await assert.rejects(
      t.asRole(role, ids.member, () => t.db.query(`select public.find_blocked_term('x', true)`)),
      /permission denied/,
      role,
    );
  }
});
