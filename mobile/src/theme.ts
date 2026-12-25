import { Platform, TextStyle } from 'react-native';

/**
 * Suno Live design tokens: "Neon Velvet".
 * A velvet-black night lit by neon pink, electric purple and cobalt light,
 * with mint reserved for live voice activity and gold for prestige tiers.
 */
export const palette = {
  night: '#07030E',
  deep: '#0F0620',
  dusk: '#190B33',
  plum: '#2A1252',
  ink: '#FFFFFF',
  text: '#F4EEFF',
  soft: '#B9ABDD',
  faint: '#7B6DA3',
  violet: '#9A4DFF',
  iris: '#C08CFF',
  magenta: '#FF3DC8',
  rose: '#FF3D8B',
  coral: '#FF7A59',
  amber: '#FFC23D',
  gold: '#FFE08A',
  cyan: '#2EE6FF',
  blue: '#4F6BFF',
  mint: '#2CF5B0',
  red: '#FF4D6D',
  glass: 'rgba(255,255,255,0.06)',
  glassHi: 'rgba(255,255,255,0.11)',
  line: 'rgba(255,255,255,0.10)',
  lineHi: 'rgba(255,255,255,0.24)',
  scrim: 'rgba(4,2,12,0.74)',
};

export const gradient = {
  brand: 'linear-gradient(120deg, #FF3D8B 0%, #C13BFF 52%, #5B5BFF 100%)',
  brandSoft:
    'linear-gradient(135deg, rgba(255,61,139,0.30) 0%, rgba(193,59,255,0.22) 50%, rgba(91,91,255,0.20) 100%)',
  sunset: 'linear-gradient(135deg, #FFB13D 0%, #FF3D8B 100%)',
  gold: 'linear-gradient(135deg, #FFF3C4 0%, #FFC23D 40%, #E87A1E 100%)',
  svip: 'linear-gradient(135deg, #FF5CF0 0%, #9A4DFF 45%, #2EE6FF 100%)',
  live: 'linear-gradient(135deg, #2CF5B0 0%, #2EE6FF 100%)',
  danger: 'linear-gradient(135deg, #FF6B6B 0%, #FF2D8B 100%)',
  glass:
    'linear-gradient(160deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.015) 100%)',
  glassStrong:
    'linear-gradient(160deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.06) 100%)',
  night: 'linear-gradient(180deg, #1B0838 0%, #0D0520 45%, #07030E 100%)',
  hero: 'linear-gradient(125deg, #FF3D8B 0%, #A43BFF 50%, #3D5BFF 100%)',
  diamond: 'linear-gradient(135deg, #C9F8FF 0%, #2EE6FF 45%, #5B5BFF 100%)',
  fade: 'linear-gradient(180deg, rgba(7,3,14,0) 0%, rgba(7,3,14,0.94) 100%)',
  /** Thin neon edge for cards: paint it on an outer view with 1px padding. */
  edge: 'linear-gradient(135deg, rgba(255,61,139,0.75) 0%, rgba(193,59,255,0.25) 45%, rgba(91,91,255,0.7) 100%)',
};

/** Covers for rooms without an uploaded image, chosen stably from the room id. */
export const covers = [
  'linear-gradient(140deg, #FF3D8B 0%, #C13BFF 55%, #5B5BFF 100%)',
  'linear-gradient(140deg, #0F7BFF 0%, #2EE6FF 60%, #7CF7D0 100%)',
  'linear-gradient(140deg, #FF7A45 0%, #FF3D8B 55%, #9A4DFF 100%)',
  'linear-gradient(140deg, #14C8A5 0%, #2B8CFF 60%, #6247FF 100%)',
  'linear-gradient(140deg, #FFB13D 0%, #FF5A3D 50%, #D6337F 100%)',
  'linear-gradient(140deg, #9A4DFF 0%, #4F6BFF 50%, #00C2FF 100%)',
  'linear-gradient(140deg, #FF5CF0 0%, #A03CF0 55%, #3D2FC8 100%)',
];
export const coverFor = (id: number) => covers[Math.abs(id) % covers.length];

export const radius = { xs: 10, sm: 14, md: 18, lg: 24, xl: 30, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30 };

type Weight = 'medium' | 'semi' | 'bold' | 'black';
const androidFamily: Record<Weight, string> = {
  medium: 'Outfit-Medium',
  semi: 'Outfit-SemiBold',
  bold: 'Outfit-Bold',
  black: 'Outfit-ExtraBold',
};
const iosWeight: Record<Weight, TextStyle['fontWeight']> = {
  medium: '500',
  semi: '600',
  bold: '700',
  black: '800',
};
/** Display typeface (Outfit on Android, SF Pro on iOS) at a given weight. */
export function display(weight: Weight): TextStyle {
  return Platform.OS === 'android'
    ? { fontFamily: androidFamily[weight] }
    : { fontWeight: iosWeight[weight] };
}

export const type = {
  hero: { fontSize: 34, lineHeight: 40, letterSpacing: -1, ...display('black') },
  title: { fontSize: 26, lineHeight: 32, letterSpacing: -0.6, ...display('bold') },
  heading: { fontSize: 18, lineHeight: 24, letterSpacing: -0.2, ...display('bold') },
  label: { fontSize: 15, letterSpacing: 0.1, ...display('semi') },
  caption: { fontSize: 11, letterSpacing: 1.4, ...display('bold') },
  number: { letterSpacing: -0.5, ...display('black') },
};

/** Soft coloured light under raised elements. Ignored where unsupported. */
export const glow = (color: string, strength = 0.45, blur = 22) =>
  `0px 10px ${blur}px ${hexAlpha(color, strength)}`;
export const lift =
  '0px 14px 30px rgba(0,0,0,0.38), inset 0px 1px 0px rgba(255,255,255,0.12)';
export const bevel =
  'inset 0px 1px 0px rgba(255,255,255,0.28), inset 0px -2px 6px rgba(0,0,0,0.25)';

export function hexAlpha(hex: string, alpha: number) {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map(c => c + c)
          .join('')
      : value;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
}

export const motion = {
  quick: 160,
  base: 260,
  slow: 420,
  stagger: 55,
  spring: { damping: 16, stiffness: 220, mass: 0.7 },
};

export const tiers = {
  VIP: { gradient: gradient.gold, color: palette.amber, label: 'VIP' },
  SVIP: { gradient: gradient.svip, color: palette.magenta, label: 'SVIP' },
};

/** Country code to regional-indicator flag emoji. */
export function flag(code?: string) {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split('')
      .map(c => 127397 + c.charCodeAt(0)),
  );
}

/** Stable avatar fill for people without a photo. */
export const avatarFill = (seed: number) =>
  [
    'linear-gradient(135deg, #9A4DFF 0%, #FF3D8B 100%)',
    'linear-gradient(135deg, #2EE6FF 0%, #5B5BFF 100%)',
    'linear-gradient(135deg, #FF9A4D 0%, #FF3D8B 100%)',
    'linear-gradient(135deg, #2CF5B0 0%, #2B8CFF 100%)',
    'linear-gradient(135deg, #FFC23D 0%, #FF5A3D 100%)',
  ][Math.abs(seed) % 5];

export const compact = (n: number) =>
  n >= 1e6
    ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M'
    : n >= 1e3
    ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K'
    : String(n);
