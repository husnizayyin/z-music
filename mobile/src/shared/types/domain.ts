export type WeatherScene = 'aurora' | 'rain' | 'snow' | 'godrays';

export type Language = 'id' | 'en';

export type CountryCode = 'ID' | 'GLOBAL' | 'US' | 'JP' | 'KR' | 'GB' | 'MY';

export interface CountryOption {
  code: CountryCode;
  short: string;
  labelId: string;
  labelEn: string;
}

export interface LyricLine {
  id: string;
  time: number;
  endTime: number;
  text: string;
  section: string;
  mood: WeatherScene;
  isInstrumental?: boolean;
  highlight?: boolean;
}

export type LyricsSource =
  | 'local-vtt'
  | 'lrclib-exact'
  | 'lrclib-synced'
  | 'ytm-native'
  | 'lrclib-plain'
  | 'none';

export interface Track {
  id: string;
  source: 'local' | 'youtube';
  title: string;
  artist: string;
  album?: string;
  durationSec: number;
  durationText: string;
  thumbnail?: string;
  videoId?: string;
  audioUri?: string;
  playedAt?: number;
}

export interface ActiveTrack extends Track {
  lyrics: LyricLine[];
  lyricsSynced: boolean;
  lyricsSource: LyricsSource;
  closingQuote: string;
}

export type PlaylistVisibility = 'public' | 'private';

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  visibility: PlaylistVisibility;
  items: Track[];
  updatedAt: string;
  createdAt: string;
}

export interface CuratedMix {
  id: string;
  key: 'chill' | 'latenight' | 'focus' | 'upbeat';
  mood: WeatherScene;
  tracks: Track[];
}

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  bio: string;
  avatarUrl?: string;
  role: 'customer' | 'super-admin';
  createdAt: string;
  followersCount: number;
  followingCount: number;
}
