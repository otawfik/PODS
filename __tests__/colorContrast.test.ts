import { ChatBackgrounds, darkTheme, lightTheme, SenderColors, ThemeColors } from '../src/constants/colors';

// WCAG 2.1 relative luminance and contrast ratio.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each([
  ['light', lightTheme],
  ['dark', darkTheme],
] as [string, ThemeColors][])('%s theme', (_name, c) => {
  it('text field edges reach 3:1 against the field and the page (WCAG 1.4.11)', () => {
    expect(contrast(c.inputBorder, c.inputBackground)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.inputBorder, c.background)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['text', 'background'],
    ['subtext', 'background'],
    ['subtext', 'card'],
    ['text', 'elevatedCard'],
    ['subtext', 'elevatedCard'],
    ['subtext', 'mutedSurface'],
    ['primary', 'background'],
    ['primary', 'card'],
    ['onPrimary', 'primary'],
    ['onInk', 'ink'],
    ['onStatus', 'danger'],
    ['onStatus', 'success'],
    ['tabBarInactive', 'tabBarBackground'],
    ['onBubbleOwn', 'bubbleOwn'],
    ['bubbleOwnMeta', 'bubbleOwn'],
    ['text', 'bubbleOther'],
    ['subtext', 'bubbleOther'],
    // Inline form errors and notes are text on the page.
    ['danger', 'background'],
    ['success', 'background'],
  ] as [keyof ThemeColors, keyof ThemeColors][])('%s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each(['light', 'dark'] as const)('chat in %s mode', (mode) => {
  const c = mode === 'light' ? lightTheme : darkTheme;

  it('names are readable on a bubble', () => {
    for (const color of SenderColors[mode]) {
      expect(contrast(color, c.bubbleOther)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(ChatBackgrounds.map((b) => [b.name, b] as const))(
    '%s: notes are readable, bubbles stand out and the pattern stays faint',
    (_name, b) => {
      expect(contrast(c.subtext, b[mode].color)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.bubbleOther, b[mode].color)).toBeGreaterThanOrEqual(1.1);
      expect(contrast(b[mode].pattern, b[mode].color)).toBeGreaterThan(1.08);
      expect(contrast(b[mode].pattern, b[mode].color)).toBeLessThan(1.35);
    },
  );
});

it('initials are readable on every avatar color', () => {
  for (const color of SenderColors.light) {
    expect(contrast(lightTheme.white, color)).toBeGreaterThanOrEqual(4.5);
  }
});

describe('dark theme', () => {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  it('is warm charcoal: surfaces lean brown, not navy', () => {
    for (const key of ['background', 'card', 'elevatedCard', 'mutedSurface', 'border', 'ink'] as const) {
      const [r, , b] = channels(darkTheme[key]);
      expect(r).toBeGreaterThan(b);
    }
  });

  it('lifts each layer off the one below', () => {
    expect(luminance(darkTheme.card)).toBeGreaterThan(luminance(darkTheme.background) * 1.5);
    expect(luminance(darkTheme.elevatedCard)).toBeGreaterThan(luminance(darkTheme.card) * 1.3);
  });

  it('draws the tab bar rule quietly instead of in ivory', () => {
    expect(darkTheme.rule).toBe(darkTheme.border);
    expect(lightTheme.rule).toBe(lightTheme.text);
  });
});

describe('banner colors', () => {
  it('each has a spoken name, so VoiceOver does not read hex codes', () => {
    const { PodBannerColors, PodBannerColorNames } = jest.requireActual('../src/constants/colors');
    for (const color of PodBannerColors) {
      expect(PodBannerColorNames[color]).toMatch(/^[A-Z][a-z]+$/);
    }
  });
});
