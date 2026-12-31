// Finds messages that are nothing but a few emoji, which a chat draws big and
// without a bubble. Written out by code point because the phone's JavaScript
// engine doesn't reliably support \p{Emoji} or Intl.Segmenter.

const MAX_BIG = 3;

const JOINER = 0x200d;
const EMOJI_STYLE = 0xfe0f;
const KEYCAP = 0x20e3;

const inRanges = (cp: number, ranges: number[][]) =>
  ranges.some(([from, to]) => cp >= from && cp <= to);

/** Drawn as emoji on their own. */
const EMOJI = [
  [0x231a, 0x231b],
  [0x23e9, 0x23ec],
  [0x23f0, 0x23f0],
  [0x23f3, 0x23f3],
  [0x25fd, 0x25fe],
  [0x2614, 0x2615],
  [0x2648, 0x2653],
  [0x267f, 0x267f],
  [0x2693, 0x2693],
  [0x26a1, 0x26a1],
  [0x26aa, 0x26ab],
  [0x26bd, 0x26be],
  [0x26c4, 0x26c5],
  [0x26ce, 0x26ce],
  [0x26d4, 0x26d4],
  [0x26ea, 0x26ea],
  [0x26f2, 0x26f3],
  [0x26f5, 0x26f5],
  [0x26fa, 0x26fa],
  [0x26fd, 0x26fd],
  [0x2705, 0x2705],
  [0x270a, 0x270b],
  [0x2728, 0x2728],
  [0x274c, 0x274c],
  [0x274e, 0x274e],
  [0x2753, 0x2755],
  [0x2757, 0x2757],
  [0x2795, 0x2797],
  [0x27b0, 0x27b0],
  [0x27bf, 0x27bf],
  [0x2b1b, 0x2b1c],
  [0x2b50, 0x2b50],
  [0x2b55, 0x2b55],
  [0x1f004, 0x1f004],
  [0x1f0cf, 0x1f0cf],
  [0x1f18e, 0x1f19a],
  [0x1f201, 0x1f265],
  [0x1f300, 0x1faff],
];
/** Plain symbols that only count as emoji when followed by EMOJI_STYLE, like ❤️. */
const SYMBOL = [
  [0xa9, 0xa9],
  [0xae, 0xae],
  [0x203c, 0x203c],
  [0x2049, 0x2049],
  [0x2122, 0x2122],
  [0x2139, 0x2139],
  [0x2194, 0x21aa],
  [0x2328, 0x23fa],
  [0x24c2, 0x24c2],
  [0x25aa, 0x27bf],
  [0x2934, 0x2935],
  [0x2b05, 0x2b07],
  [0x3030, 0x303d],
  [0x3297, 0x3299],
  [0x1f170, 0x1f17f],
];
const isFlagLetter = (cp: number) => cp >= 0x1f1e6 && cp <= 0x1f1ff;
const isSkinTone = (cp: number) => cp >= 0x1f3fb && cp <= 0x1f3ff;
const isTag = (cp: number) => cp >= 0xe0020 && cp <= 0xe007f;
const isKey = (cp: number) => (cp >= 0x30 && cp <= 0x39) || cp === 0x23 || cp === 0x2a;

/** Where the emoji starting at `i` ends, or -1 if there isn't one. */
function emojiEnd(cps: number[], start: number): number {
  let i = start;
  if (isKey(cps[i])) {
    if (cps[i + 1] === EMOJI_STYLE) i += 1;
    return cps[i + 1] === KEYCAP ? i + 2 : -1;
  }
  if (isFlagLetter(cps[i])) return isFlagLetter(cps[i + 1]) ? i + 2 : -1;
  for (;;) {
    const cp = cps[i];
    if (cp === undefined) return -1;
    i += 1;
    const styled = cps[i] === EMOJI_STYLE;
    if (!inRanges(cp, EMOJI)) {
      const joined = isSkinTone(cps[i]) || cps[i] === JOINER || i - 1 > start;
      if (!inRanges(cp, SYMBOL) || !(styled || joined)) return -1;
    }
    if (styled) i += 1;
    if (isSkinTone(cps[i])) i += 1;
    while (isTag(cps[i])) i += 1;
    if (cps[i] !== JOINER) return i;
    i += 1;
  }
}

/** How many emoji a message is made of, if it is only 1 to 3 of them. Otherwise 0. */
export function bigEmojiCount(text: string): number {
  const cps = Array.from(text.replace(/\s+/g, ''), (c) => c.codePointAt(0) ?? 0);
  let count = 0;
  for (let i = 0; i < cps.length; count++) {
    if (count === MAX_BIG) return 0;
    i = emojiEnd(cps, i);
    if (i < 0) return 0;
  }
  return count;
}
