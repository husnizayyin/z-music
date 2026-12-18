export type ThemeMode = 'dark' | 'light';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  bgBlack: string;
  fg: string;
  card: string;
  cardDeep: string;
  surface: string;
  surfaceElevated: string;
  muted: string;
  subtle: string;
  border: string;
  rail: string;
  glass: string;
  miniPlayerBg: string;
  brand: string;
  brandText: string;
  brandSoft: string;
  onBrand: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  scrim: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bg: '#121212',
  bgBlack: '#000000',
  fg: '#FFFFFF',
  card: '#181818',
  cardDeep: '#242424',
  surface: '#282828',
  surfaceElevated: '#2A2A2A',
  muted: '#B3B3B3',
  subtle: '#727272',
  border: 'rgba(255,255,255,0.08)',
  rail: 'rgba(255,255,255,0.22)',
  glass: 'rgba(18,18,18,0.94)',
  miniPlayerBg: '#2B2320',
  brand: '#1ED760',
  brandText: '#1ED760',
  brandSoft: 'rgba(30,215,96,0.16)',
  onBrand: '#000000',
  danger: '#E91429',
  dangerSoft: 'rgba(233,20,41,0.14)',
  dangerBorder: 'rgba(233,20,41,0.34)',
  scrim: 'rgba(0,0,0,0.74)',
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bg: '#FFFFFF',
  bgBlack: '#F4F4F4',
  fg: '#121212',
  card: '#F6F6F6',
  cardDeep: '#EFEFEF',
  surface: '#E6E6E6',
  surfaceElevated: '#EBEBEB',
  muted: '#5E5E5E',
  subtle: '#8A8A8A',
  border: 'rgba(18,18,18,0.10)',
  rail: 'rgba(18,18,18,0.16)',
  glass: 'rgba(255,255,255,0.94)',
  miniPlayerBg: '#F0ECEA',
  brand: '#1DB954',
  brandText: '#15803D',
  brandSoft: 'rgba(29,185,84,0.16)',
  onBrand: '#000000',
  danger: '#D32F2F',
  dangerSoft: 'rgba(211,47,47,0.10)',
  dangerBorder: 'rgba(211,47,47,0.28)',
  scrim: 'rgba(0,0,0,0.52)',
};

export const FONTS = {
  sans: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  script: 'ReenieBeanie_400Regular',
} as const;

export const RADII = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 999,
} as const;

export const SPOTIFY_BROWSE_CATEGORIES = [
  { id: 'pop', labelId: 'Pop Indonesia', labelEn: 'Indonesian Pop', query: 'pop indonesia hits', color: '#E13300' },
  { id: 'indie', labelId: 'Indie & Santai', labelEn: 'Indie & Chill', query: 'indie indonesia chill', color: '#1E3264' },
  { id: 'kpop', labelId: 'K-Pop', labelEn: 'K-Pop', query: 'kpop top hits', color: '#E8115B' },
  { id: 'jpop', labelId: 'J-Pop & Anime', labelEn: 'J-Pop & Anime', query: 'jpop hits', color: '#8D67AB' },
  { id: 'rnb', labelId: 'R&B & Soul', labelEn: 'R&B & Soul', query: 'rnb soul chill', color: '#BC5900' },
  { id: 'acoustic', labelId: 'Akustik', labelEn: 'Acoustic', query: 'acoustic ballad', color: '#148A08' },
  { id: 'focus', labelId: 'Fokus & Lofi', labelEn: 'Focus & Lo-Fi', query: 'lofi chill beats', color: '#0D73EC' },
  { id: 'viral', labelId: 'Viral Global', labelEn: 'Global Viral', query: 'global viral songs', color: '#503750' },
] as const;

export const MIX_CARD_ACCENTS: Record<string, { bg: string; stripe: string }> = {
  chill: { bg: '#1E3A5F', stripe: '#60A5FA' },
  latenight: { bg: '#3B234A', stripe: '#C084FC' },
  focus: { bg: '#1A4331', stripe: '#1ED760' },
  upbeat: { bg: '#5C2424', stripe: '#F87171' },
};

export function getPalette(mode: ThemeMode): ThemePalette {
  return mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}
