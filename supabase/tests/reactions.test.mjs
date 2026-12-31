// Reactions and GIFs: 20261230000100_reactions_and_gifs.sql.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

const ava = '00000000-0000-0000-0000-0000000000b1';
const ben = '00000000-0000-0000-0000-0000000000b2';
const cy = '00000000-0000-0000-0000-0000000000b3'; // not in the pod
const HEART = '❤️';

let t;
let pod;
let msg;

const send = (uid, extra = {}) => {
  const row = { pod_id: pod, sender_id: uid, sender_name: 'X', message: 'hi', ...extra };
  const cols = Object.keys(row);
  return t.asUser(uid, () =>
    t.db.query(
      `insert into public.messages (${cols.join(', ')})
       values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
      Object.values(row),
    ),
  );
};
const react = (uid, emoji, id = msg) =>
  t.asUser(uid, () => t.db.query(`select public.react_to_message($1, $2)`, [id, emoji]));
const reactions = async (id = msg) =>
  (await t.one(`select reactions from public.messages where id = $1`, [id])).reactions;

before(async () => {
  t = await createTestDb();
  await t.signUp(ava, 'ava@bu.edu', { display_name: 'Ava' });
  await t.signUp(ben, 'ben@bu.edu', { display_name: 'Ben' });
  await t.signUp(cy, 'cy@bu.edu', { display_name: 'Cy' });
  pod = (
    await t.asUser(ava, () =>
      t.db.query(`select public.create_pod('Runners', '', 'Sports', 'public', '#1F2A44') as id`),
    )
  ).rows[0].id;
  await t.asUser(ben, () => t.db.query(`select public.join_pod($1)`, [pod]));
  msg = (await send(ava)).rows[0].id;
});

test('one reaction each: add, change, take back', async () => {
  assert.deepEqual(await reactions(), {});
  await react(ben, HEART);
  await react(ava, '😂');
  assert.deepEqual(await reactions(), { [ben]: HEART, [ava]: '😂' });
  await react(ben, '🔥');
  assert.equal((await reactions())[ben], '🔥');
  await react(ben, null);
  assert.deepEqual(await reactions(), { [ava]: '😂' });
});

test('only people in the chat, only emoji on the list, only through the function', async () => {
  await assert.rejects(react(cy, HEART), /no longer available/);
  await assert.rejects(react(ben, 'loser'), /reaction/);
  await assert.rejects(react(ben, HEART, '00000000-0000-0000-0000-000000000999'), /no longer/);
  await assert.rejects(
    t.asUser(ava, () =>
      t.db.query(`update public.messages set reactions = '{}' where id = $1`, [msg]),
    ),
    /permission denied/,
  );
  // Nobody can send a message that already has hearts on it, or backdate one.
  await assert.rejects(send(ava, { reactions: `{"${ben}":"❤️"}` }), /permission denied/);
  await assert.rejects(send(ava, { created_at: '2020-01-01' }), /permission denied/);
  await assert.rejects(
    t.asRole('anon', null, () =>
      t.db.query(`select public.react_to_message($1, $2)`, [msg, HEART]),
    ),
    /permission denied/,
  );
});

test('no reacting to someone you have a block with', async () => {
  await t.asUser(ben, () => t.db.query(`select public.block_user($1)`, [ava]));
  await assert.rejects(react(ben, HEART), /no longer available/);
  await t.asUser(ben, () => t.db.query(`select public.unblock_user($1)`, [ava]));
});

test('a GIF is a KLIPY link with its size, all or nothing', async () => {
  const gif = {
    message: 'GIF',
    gif_url: 'https://static.klipy.com/ii/abc/14/af/x.webp?cid=1',
    gif_width: 498,
    gif_height: 280,
    gif_slug: 'hello-hi-662',
  };
  await send(ben, gif);
  for (const bad of [
    { ...gif, gif_url: 'https://evil.example/x.webp' },
    { ...gif, gif_url: 'https://static.klipy.com.evil.example/x.webp' },
    { ...gif, gif_url: 'http://static.klipy.com/x.webp' },
    { ...gif, gif_width: 90000 },
    { ...gif, gif_height: null },
  ]) {
    await assert.rejects(send(ben, bad), /check constraint/, JSON.stringify(bad));
  }
});

test('reporting a GIF records which one', async () => {
  const id = (
    await send(ben, {
      message: 'GIF',
      gif_url: 'https://static2.klipy.com/a.webp',
      gif_width: 200,
      gif_height: 200,
      gif_slug: 'bad-one',
    })
  ).rows[0].id;
  await t.asUser(ava, () =>
    t.db.query(`select public.report_content('message', $1, 'sexual')`, [id]),
  );
  const row = await t.one(`select snapshot from public.reports where target_id = $1`, [id]);
  assert.equal(row.snapshot.gifUrl, 'https://static2.klipy.com/a.webp');
  assert.equal(row.snapshot.gifSlug, 'bad-one');
  // Plain messages are unchanged.
  await t.asUser(ben, () =>
    t.db.query(`select public.report_content('message', $1, 'other')`, [msg]),
  );
  const plain = await t.one(`select snapshot from public.reports where target_id = $1`, [msg]);
  assert.ok(!('gifUrl' in plain.snapshot));
});

test('deleting an account takes its reactions with it', async () => {
  await react(ben, HEART);
  await t.asService(() => t.db.query(`select public.delete_account_data($1)`, [ben]));
  assert.deepEqual(await reactions(), { [ava]: '😂' });
});
