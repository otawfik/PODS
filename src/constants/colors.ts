// Campus Paper — the Pods color system.
// Light ("Day edition") is ivory paper, navy ink and a terracotta accent.
// Dark ("Night edition") keeps the same voice on warm charcoal, with each
// layer (page, card, raised) visibly lighter than the one below.
// Every text/background pair below was picked to reach WCAG AA (4.5:1).

export interface ThemeColors {
  /** Accent: buttons, links, active tab, kickers. */
  primary: string;
  /** Text/icons drawn on top of `primary`. */
  onPrimary: string;
  background: string;
  card: string;
  elevatedCard: string;
  /** Quiet fill for chips, segmented controls, inactive tags. */
  mutedSurface: string;
  text: string;
  subtext: string;
  border: string;
  /** The line above the tab bar: a printed ink rule by day, a quiet edge at night. */
  rule: string;
  /** Masthead/hero blocks (Activity Detail header, avatars). */
  ink: string;
  /** Text/icons drawn on top of `ink`. */
  onInk: string;
  danger: string;
  success: string;
  warning: string;
  /** Text/icons drawn on top of `danger` or `success`. */
  onStatus: string;
  white: string;
  black: string;
  shadow: string;
  inputBackground: string;
  /** Text field edge: 3:1 against the field and the page (WCAG 1.4.11). */
  inputBorder: string;
  primaryGlow: string;
  tabBarBackground: string;
  tabBarInactive: string;
  /** Chat bubbles: yours, the ink and small print on it, and everyone else's. */
  bubbleOwn: string;
  onBubbleOwn: string;
  bubbleOwnMeta: string;
  bubbleOther: string;
}

export const lightTheme: ThemeColors = {
  primary: '#B04425',
  onPrimary: '#FFFFFF',
  background: '#F6F1E7',
  card: '#FFFDF8',
  elevatedCard: '#FFFFFF',
  mutedSurface: '#EFE6D6',
  text: '#1F2A44',
  subtext: '#5E6475',
  border: '#E2DACB',
  rule: '#1F2A44',
  ink: '#1F2A44',
  onInk: '#F6F1E7',
  danger: '#B42318',
  success: '#2A6F46',
  warning: '#8A5A12',
  onStatus: '#FFFFFF',
  white: '#FFFFFF',
  black: '#000000',
  shadow: 'rgba(31,42,68,0.08)',
  inputBackground: '#FFFDF8',
  inputBorder: '#888A91',
  primaryGlow: 'rgba(176,68,37,0.10)',
  tabBarBackground: '#F6F1E7',
  tabBarInactive: '#666B7D',
  bubbleOwn: '#F5D5C6',
  onBubbleOwn: '#3B1A0E',
  bubbleOwnMeta: '#7A4632',
  bubbleOther: '#FFFFFF',
};

export const darkTheme: ThemeColors = {
  primary: '#EE8A63',
  onPrimary: '#2A1209',
  background: '#15120F',
  card: '#211D19',
  elevatedCard: '#2B2621',
  mutedSurface: '#2E2823',
  text: '#F4ECE0',
  subtext: '#B3A899',
  border: '#38312A',
  rule: '#38312A',
  ink: '#43352B',
  onInk: '#F4ECE0',
  danger: '#F07167',
  success: '#7CCB98',
  warning: '#E8B05C',
  onStatus: '#1C0F0B',
  white: '#FFFFFF',
  black: '#000000',
  shadow: 'rgba(0,0,0,0.4)',
  inputBackground: '#211D19',
  inputBorder: '#7D7266',
  primaryGlow: 'rgba(238,138,99,0.14)',
  tabBarBackground: '#1B1714',
  tabBarInactive: '#A0958A',
  bubbleOwn: '#6B3422',
  onBubbleOwn: '#FCEFE7',
  bubbleOwnMeta: '#E3BBA8',
  bubbleOther: '#2B2621',
};

// Static — not theme-dependent. Muted "printed" tones; all carry white text.
export const CategoryColors: Record<string, string> = {
  Study: '#2F5D8A',
  Sports: '#9A6416',
  Social: '#4F6B47',
  Food: '#B04425',
  Gym: '#6E4A7E',
  Other: '#5E6475',
  Gaming: '#2C6E6F',
};

export const PodBannerColors = [
  '#1F2A44', '#B04425', '#4F6B47', '#2F5D8A', '#9A6416',
  '#6E4A7E', '#2C6E6F', '#7A3B2E', '#3E4C6E', '#5E6475',
];

/** What VoiceOver says for each banner color in the color pickers. */
export const PodBannerColorNames: Record<string, string> = {
  '#1F2A44': 'Navy',
  '#B04425': 'Brick',
  '#4F6B47': 'Moss',
  '#2F5D8A': 'Blue',
  '#9A6416': 'Ochre',
  '#6E4A7E': 'Plum',
  '#2C6E6F': 'Teal',
  '#7A3B2E': 'Rust',
  '#3E4C6E': 'Slate',
  '#5E6475': 'Gray',
};

/** Drawn on banners and covers. All of them sit on a PodBannerColors color or a photo. */
export const BannerInk = {
  pattern: 'rgba(255,255,255,0.20)',
  letter: 'rgba(255,255,255,0.70)',
  /** Behind buttons, so white icons read on any photo. */
  scrim: 'rgba(0,0,0,0.45)',
};

/** Dims the screen behind a bottom sheet. */
export const SheetScrim = 'rgba(0,0,0,0.4)';

/** One per person in a group chat. Light ones also carry white initials on avatars. */
export const SenderColors = {
  light: ['#B93A50', '#96600F', '#1F7A6B', '#2A6DB0', '#7350C0', '#A63F91', '#47792C', '#B04A25'],
  dark: ['#F08A9B', '#E5A450', '#5CC4B3', '#7DB2EC', '#B39AF0', '#E285CF', '#8CC46C', '#F0916E'],
};

interface ChatTone {
  color: string;
  /** The campus doodles, just visible on `color`. */
  pattern: string;
}

export interface ChatBackgroundColor {
  id: string;
  name: string;
  light: ChatTone;
  dark: ChatTone;
}

/** Built-in chat backgrounds. The first is the default; ids are saved on phones, so keep them. */
export const ChatBackgrounds: ChatBackgroundColor[] = [
  { id: 'paper', name: 'Paper', light: { color: '#F0E8D9', pattern: '#E0D4BF' }, dark: { color: '#15120F', pattern: '#26201A' } },
  { id: 'moss', name: 'Moss', light: { color: '#E1E8D8', pattern: '#CFDAC2' }, dark: { color: '#15200F', pattern: '#24321B' } },
  { id: 'sky', name: 'Sky', light: { color: '#DCE7F0', pattern: '#C8D7E4' }, dark: { color: '#0D1B28', pattern: '#192A3A' } },
  { id: 'blush', name: 'Blush', light: { color: '#F5E1DA', pattern: '#E7CCC1' }, dark: { color: '#291612', pattern: '#3A231D' } },
  { id: 'lilac', name: 'Lilac', light: { color: '#E8E2F0', pattern: '#D7CDE4' }, dark: { color: '#1E162D', pattern: '#2D2340' } },
  { id: 'honey', name: 'Honey', light: { color: '#F5E6C4', pattern: '#E6D3A6' }, dark: { color: '#261D08', pattern: '#372B10' } },
];
