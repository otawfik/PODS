// Profile photos, pod banners and the extra profile fields:
// 20261230000000_photos_and_profile_extras.sql.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from './helpers.mjs';

const ava = '00000000-0000-0000-0000-0000000000a1';
const ben = '00000000-0000-0000-0000-0000000000a2';
const FILE = (n) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}.jpg`;

let t;
let pod;

before(async () => {
  t = await createTestDb();
  await t.signUp(ava, 'ava@bu.edu', { display_name: 'Ava' });
  await t.signUp(ben, 'ben@bu.edu', { display_name: 'Ben' });
  pod = (
    await t.asUser(ava, () =>
      t.db.query(`select public.create_pod('Runners', '', 'Sports', 'public', '#1F2A44') as id`),
    )
  ).rows[0].id;
  await t.asUser(ben, () => t.db.query(`select public.join_pod($1)`, [pod]));
});

const begin = async (user, kind, podId = null) =>
  (
    await t.asService(() =>
      t.db.query(`select public.begin_photo_upload($1, $2, $3) as id`, [user, kind, podId]),
    )
  ).rows[0].id;
const finish = (check, path) =>
  t.asService(() => t.db.query(`select public.finish_photo_upload($1, $2)`, [check, path]));
const removals = async () =>
  (await t.db.query(`select bucket, path from public.photo_removals order by id`)).rows;

test('both buckets are public, JPEG only and small', async () => {
  const { rows } = await t.db.query(`select * from storage.buckets order by id`);
  assert.deepEqual(
    rows.map((b) => [b.id, b.public, b.allowed_mime_types]),
    [
      ['avatars', true, ['image/jpeg']],
      ['banners', true, ['image/jpeg']],
    ],
  );
  assert.ok(rows.every((b) => Number(b.file_size_limit) <= 1048576));
});

test('students edit the new profile fields, never the photo path', async () => {
  await t.asUser(ava, () =>
    t.db.query(
      `update public.profiles
          set avatar_color = '#4F6B47', cover_color = '#2F5D8A', class_year = 2028, pronouns = 'she/her'
        where id = $1`,
      [ava],
    ),
  );
  const row = await t.one(`select * from public.profiles where id = $1`, [ava]);
  assert.equal(row.avatar_color, '#4F6B47');
  assert.equal(row.class_year, 2028);
  // Other students can read them.
  const seen = await t.asUser(ben, () =>
    t.one(
      `select avatar_color, cover_color, class_year, pronouns from public.profiles where id = $1`,
      [ava],
    ),
  );
  assert.equal(seen.pronouns, 'she/her');
  await assert.rejects(
    t.asUser(ava, () =>
      t.db.query(`update public.profiles set profile_photo = $2 where id = $1`, [
        ava,
        `${ava}/${FILE(1)}`,
      ]),
    ),
    /permission denied/,
  );
});

test('bad colors, years and pronouns are refused', async () => {
  const set = (sql) =>
    t.asUser(ava, () => t.db.query(`update public.profiles set ${sql} where id = $1`, [ava]));
  await assert.rejects(set(`avatar_color = 'red; x'`), /check constraint/);
  await assert.rejects(set(`class_year = 1200`), /check constraint/);
  await assert.rejects(set(`pronouns = '${'x'.repeat(31)}'`), /check constraint/);
  await assert.rejects(set(`pronouns = 'fuck/you'`), /isn't allowed/);
});

test('admins edit a pod’s look and text, but not its members, admins, code or photo', async () => {
  const set = (uid, sql) =>
    t.asUser(uid, () =>
      t.db.query(`update public.pods set ${sql} where id = $1 returning id`, [pod]),
    );
  assert.equal(
    (await set(ava, `banner_pattern = 'doodles', banner_color = '#2C6E6F', name = 'BU Runners'`))
      .rows.length,
    1,
  );
  assert.equal((await set(ben, `banner_pattern = 'dots'`)).rows.length, 0);
  await assert.rejects(set(ava, `banner_pattern = 'glitter'`), /check constraint/);
  for (const sql of [
    `members = '{}'`,
    `admins = '{${ben}}'`,
    `invite_code = 'AAAAAA'`,
    `member_count = 900`,
    `banner_photo = '${pod}/${FILE(1)}'`,
  ]) {
    await assert.rejects(set(ava, sql), /permission denied/, sql);
  }
});

test('only the server can start, finish or refuse an upload', async () => {
  const id = await begin(ava, 'avatar');
  for (const [sql, params] of [
    [`select public.begin_photo_upload($1, 'avatar', null)`, [ava]],
    [`select public.finish_photo_upload($1, 'x')`, [id]],
    [`select public.refuse_photo_upload($1, 'sexual')`, [id]],
    [`select * from public.photo_checks where id = $1`, [id]],
    [`select * from public.photo_removals where path = $1`, ['x']],
  ]) {
    await assert.rejects(
      t.asUser(ava, () => t.db.query(sql, params)),
      /permission denied/,
      sql,
    );
  }
});

test('a checked photo goes on the profile; the one it replaces is queued for deletion', async () => {
  const first = `${ava}/${FILE(1)}`;
  const second = `${ava}/${FILE(2)}`;
  await finish(await begin(ava, 'avatar'), first);
  assert.equal(
    (await t.one(`select profile_photo from public.profiles where id = $1`, [ava])).profile_photo,
    first,
  );
  assert.deepEqual(await removals(), []);
  await finish(await begin(ava, 'avatar'), second);
  assert.deepEqual(await removals(), [{ bucket: 'avatars', path: first }]);
});

test('a check is used once, and only for its owner’s folder', async () => {
  const used = await begin(ava, 'avatar');
  await finish(used, `${ava}/${FILE(3)}`);
  await assert.rejects(finish(used, `${ava}/${FILE(4)}`), /already used/);
  await assert.rejects(finish(await begin(ava, 'avatar'), `${ben}/${FILE(5)}`), /constraint/);

  const refused = await begin(ava, 'avatar');
  await t.asService(() => t.db.query(`select public.refuse_photo_upload($1, 'sexual')`, [refused]));
  await assert.rejects(finish(refused, `${ava}/${FILE(6)}`), /already used/);
});

test('banners: admins only, checked again when the photo is ready', async () => {
  await assert.rejects(begin(ben, 'banner', pod), /Only pod admins/);
  await assert.rejects(begin(ava, 'banner'), /Only pod admins/);
  await t.asUser(ava, () => t.db.query(`select public.grant_pod_admin($1, $2)`, [pod, ben]));
  const bens = await begin(ben, 'banner', pod);
  await t.asUser(ava, () => t.db.query(`select public.remove_pod_admin($1, $2)`, [pod, ben]));
  await assert.rejects(finish(bens, `${pod}/${FILE(7)}`), /Only pod admins/);

  await finish(await begin(ava, 'banner', pod), `${pod}/${FILE(8)}`);
  assert.equal(
    (await t.one(`select banner_photo from public.pods where id = $1`, [pod])).banner_photo,
    `${pod}/${FILE(8)}`,
  );
});

test('removing a photo: your own, or a banner you run', async () => {
  const remove = (uid, kind, id = null) =>
    t.asUser(uid, () => t.db.query(`select public.remove_photo($1, $2)`, [kind, id]));
  await assert.rejects(remove(ben, 'banner', pod), /Only pod admins/);
  await remove(ava, 'banner', pod);
  await remove(ava, 'avatar');
  assert.equal(
    (await t.one(`select banner_photo from public.pods where id = $1`, [pod])).banner_photo,
    null,
  );
  const queued = await removals();
  assert.ok(queued.some((r) => r.bucket === 'banners' && r.path === `${pod}/${FILE(8)}`));
  assert.ok(queued.some((r) => r.bucket === 'avatars' && r.path === `${ava}/${FILE(3)}`));
});

test('twenty uploads a day, then wait', async () => {
  const before = Number(
    (await t.one(`select count(*) as n from public.photo_checks where profile_id = $1`, [ben])).n,
  );
  for (let i = before; i < 20; i++) await begin(ben, 'avatar');
  await assert.rejects(begin(ben, 'avatar'), /Try again tomorrow/);
  await t.db.query(
    `update public.photo_checks set created_at = now() - interval '25 hours' where profile_id = $1`,
    [ben],
  );
  await begin(ben, 'avatar');
});

test('reports keep a note of the photo they are about', async () => {
  await finish(await begin(ava, 'avatar'), `${ava}/${FILE(9)}`);
  await finish(await begin(ava, 'banner', pod), `${pod}/${FILE(10)}`);
  await t.asUser(ben, () =>
    t.db.query(`select public.report_content('user', $1, 'sexual')`, [ava]),
  );
  await t.asUser(ben, () => t.db.query(`select public.report_content('pod', $1, 'other')`, [pod]));
  const { rows } = await t.db.query(
    `select target_type, snapshot from public.reports order by target_type`,
  );
  assert.equal(rows[0].snapshot.bannerPhoto, `${pod}/${FILE(10)}`);
  assert.equal(rows[1].snapshot.photo, `${ava}/${FILE(9)}`);
});

test('deleting the account queues its photo, its pod’s banner, and drops its checks', async () => {
  await t.asUser(ben, () => t.db.query(`select public.leave_pod($1)`, [pod]));
  await t.db.query(`delete from public.photo_removals`);
  await t.asService(() => t.db.query(`select public.delete_account_data($1)`, [ava]));
  // The profile is still there if the login delete has to be retried, but the photo isn't.
  assert.equal(
    (await t.one(`select profile_photo from public.profiles where id = $1`, [ava])).profile_photo,
    null,
  );
  await t.db.query(`delete from auth.users where id = $1`, [ava]);
  const queued = await removals();
  assert.deepEqual(queued.map((r) => `${r.bucket}/${r.path}`).sort(), [
    `avatars/${ava}/${FILE(9)}`,
    `banners/${pod}/${FILE(10)}`,
  ]);
  assert.equal(
    (await t.one(`select count(*)::int as n from public.photo_checks where profile_id = $1`, [ava]))
      .n,
    0,
  );
});

test('a photo in an open report is kept until someone has looked at it', async () => {
  const cat = '00000000-0000-0000-0000-0000000000a3';
  const dan = '00000000-0000-0000-0000-0000000000a4';
  await t.signUp(cat, 'cat@bu.edu', { display_name: 'Cat' });
  await t.signUp(dan, 'dan@bu.edu', { display_name: 'Dan' });
  await t.db.query(`delete from public.photo_removals`);
  const ready = async () =>
    (
      await t.asService(() => t.db.query(`select path from public.next_photo_removals(100)`))
    ).rows.map((r) => r.path);

  const [reported, other] = [`${cat}/${FILE(71)}`, `${cat}/${FILE(72)}`];
  await finish(await begin(cat, 'avatar'), reported);
  const { id } = (
    await t.asUser(dan, () =>
      t.db.query(`select public.report_content('user', $1, 'sexual') as id`, [cat]),
    )
  ).rows[0];
  await finish(await begin(cat, 'avatar'), other);
  await t.asUser(cat, () => t.db.query(`select public.remove_photo('avatar')`));
  assert.deepEqual(await ready(), [other]);

  await t.db.query(`update public.reports set status = 'reviewing' where id = $1`, [id]);
  assert.deepEqual(await ready(), [other]);
  await t.db.query(`update public.reports set status = 'resolved' where id = $1`, [id]);
  assert.deepEqual(await ready(), [reported, other]);
  await assert.rejects(
    t.asUser(cat, () => t.db.query(`select * from public.next_photo_removals(100)`)),
    /permission denied/,
  );
});
