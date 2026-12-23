// Campus Paper — the Pods color system.
// Light ("Day edition") is ivory paper, navy ink and a terracotta accent.
// Dark ("Night edition") keeps the same voice on deep navy.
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
  /** Navy masthead/hero blocks (Activity Detail header, avatars). */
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
  primary: '#E8835F',
  onPrimary: '#121826',
  background: '#121826',
  card: '#1A2234',
  elevatedCard: '#212A3F',
  mutedSurface: '#232C42',
  text: '#F1EADB',
  subtext: '#A9AEBD',
  border: '#2C3550',
  ink: '#243152',
  onInk: '#F1EADB',
  danger: '#F07167',
  success: '#6FCF97',
  warning: '#E8B05C',
  onStatus: '#121826',
  white: '#FFFFFF',
  black: '#000000',
  shadow: 'rgba(0,0,0,0.4)',
  inputBackground: '#1A2234',
  inputBorder: '#666D82',
  primaryGlow: 'rgba(232,131,95,0.14)',
  tabBarBackground: '#121826',
  tabBarInactive: '#8C92A3',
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
