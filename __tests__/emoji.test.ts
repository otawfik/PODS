import fs from 'fs';
import path from 'path';
import { QUICK_REACTIONS, REACTIONS } from '../src/constants/reactions';
import { bigEmojiCount } from '../src/utils/emoji';
import { summarizeReactions } from '../src/utils/reactions';

describe('bigEmojiCount', () => {
  it.each([
    ['😂', 1],
    [' 🔥 🔥 ', 2],
    ['❤️🎉☕', 3],
    ['👍🏽', 1], // skin tone
    ['👩‍👩‍👧‍👦', 1], // family: one emoji made of four
    ['🏳️‍🌈🇺🇸', 2], // rainbow flag, country flag
    ['🏴󠁧󠁢󠁳󠁣󠁴󠁿', 1], // Scotland
    ['1️⃣', 1],
    ['❤️‍🔥', 1],
  ])('counts %s as %i', (text, count) => {
    expect(bigEmojiCount(text)).toBe(count);
  });

  it.each(['', '   ', 'hi', 'ok 👍', '🎉🎉🎉🎉', '123', '#', '™', '❤', '<3', '🇺'])(
    'leaves "%s" as a normal message',
    (text) => {
      expect(bigEmojiCount(text)).toBe(0);
    },
  );
});

describe('reactions', () => {
  it('counts them, most used first, and knows which is yours', () => {
    const summary = summarizeReactions({ ana: '😂', ben: '❤️', omar: '❤️' }, 'omar');
    expect(summary).toEqual({ emoji: ['❤️', '😂'], total: 3, mine: '❤️' });
    expect(summarizeReactions({}, 'omar')).toBeNull();
    expect(summarizeReactions(undefined, 'omar')).toBeNull();
  });

  it('offers exactly what the database accepts', () => {
    const dir = path.join(__dirname, '../supabase/migrations');
    const sql = fs
      .readdirSync(dir)
      .sort()
      .map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
      .filter((s) => s.includes('function public.react_to_message'))
      .at(-1)!;
    const list = sql.slice(sql.indexOf('<> all (array['), sql.indexOf(']) then'));
    const accepted = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(accepted.sort()).toEqual([...REACTIONS].sort());
    expect(new Set(REACTIONS).size).toBe(REACTIONS.length);
    expect(REACTIONS).toEqual(expect.arrayContaining(QUICK_REACTIONS));
  });

  it('are all real emoji', () => {
    for (const e of REACTIONS) expect([e, bigEmojiCount(e)]).toEqual([e, 1]);
  });
});
