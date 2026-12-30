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
