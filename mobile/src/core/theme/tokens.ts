export type ThemeMode = 'dark' | 'light';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  fg: string;
  card: string;
  cardDeep: string;
  surface: string;
  muted: string;
  border: string;
  rail: string;
  glass: string;
  brand: string;
  brandText: string;
  brandSoft: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  scrim: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bg: '#0c0c0b',
  fg: '#f4f4f1',
  card: '#141413',
  cardDeep: '#0f0f0e',
  surface: '#1f1f1d',
  muted: '#989790',
  border: 'rgba(244,244,241,0.09)',
  rail: 'rgba(244,244,241,0.08)',
  glass: 'rgba(20,20,19,0.88)',
  brand: '#adfa1d',
  brandText: '#b8f542',
  brandSoft: 'rgba(173,250,29,0.12)',
  danger: '#f87171',
  dangerSoft: 'rgba(239,68,68,0.12)',
  dangerBorder: 'rgba(239,68,68,0.32)',
  scrim: 'rgba(0,0,0,0.68)',
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bg: '#fafaf8',
  fg: '#111110',
  card: '#ffffff',
  cardDeep: '#f4f3ef',
  surface: '#ecebe6',
  muted: '#666560',
  border: 'rgba(17,17,16,0.10)',
  rail: 'rgba(17,17,16,0.08)',
  glass: 'rgba(250,250,248,0.90)',
  brand: '#adfa1d',
  brandText: '#3f6212',
  brandSoft: 'rgba(173,250,29,0.22)',
  danger: '#dc2626',
  dangerSoft: 'rgba(220,38,38,0.08)',
  dangerBorder: 'rgba(220,38,38,0.28)',
  scrim: 'rgba(17,17,16,0.52)',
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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export function getPalette(mode: ThemeMode): ThemePalette {
  return mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}
