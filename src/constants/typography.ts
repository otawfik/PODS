import {
  Fraunces_600SemiBold,
  Fraunces_800ExtraBold,
} from '@expo-google-fonts/fraunces';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';

/**
 * Campus Paper typefaces: Fraunces (serif) for headlines, Inter for
 * everything else. In styles, set `fontFamily: FONTS.display` on headings
 * and pick the weight with `fontWeight` as usual — the Text component in
 * components/Typography maps weight to the right font file.
 */
export const FONTS = {
  display: 'Fraunces',
  body: 'Inter',
} as const;

/** Passed to useFonts() in App.tsx. */
export const FONT_ASSETS = {
  Fraunces_600SemiBold,
  Fraunces_800ExtraBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
};

type Weight = string | number | undefined;

function weightNumber(w: Weight): number {
  if (w === 'bold') return 700;
  if (w === 'normal' || w === undefined) return 400;
  const n = Number(w);
  return Number.isFinite(n) ? n : 400;
}

/** The loaded font file for a family + weight. */
export function resolveFont(family: string | undefined, weight: Weight): string {
  const w = weightNumber(weight);
  if (family === FONTS.display) {
    return w >= 700 ? 'Fraunces_800ExtraBold' : 'Fraunces_600SemiBold';
  }
  if (family && family !== FONTS.body) return family; // explicit other font
  if (w >= 800) return 'Inter_800ExtraBold';
  if (w >= 700) return 'Inter_700Bold';
  if (w >= 600) return 'Inter_600SemiBold';
  if (w >= 500) return 'Inter_500Medium';
  return 'Inter_400Regular';
}
