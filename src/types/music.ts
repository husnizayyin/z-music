import type { WeatherScene } from '../components/HeroAtmosphere';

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

export interface CuratedSnippet {
  id: string;
  label: string;
  section: string;
  timestamp: number;
  lines: string[];
  mood: WeatherScene;
}

export interface YtmSearchResult {
  videoId: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  durationText: string;
  thumbnail: string;
}

export type LyricsSource =
  | 'local-vtt'
  | 'lrclib-exact'
  | 'lrclib-synced'
  | 'ytm-native'
  | 'lrclib-plain'
  | 'none';

export interface PlaylistItem {
  id: string;
  source: 'local' | 'youtube';
  title: string;
  artist: string;
  album?: string;
  durationSec: number;
  durationText: string;
  thumbnail?: string;
  videoId?: string;
  playedAt?: number;
}

export interface CuratedMix {
  id: string;
  key: 'chill' | 'latenight' | 'focus' | 'upbeat';
  mood: WeatherScene;
  tracks: YtmSearchResult[];
}

export type PlaylistVisibility = 'public' | 'private';

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  visibility: PlaylistVisibility;
  ownerId?: string;
  isSystem?: boolean;
  items: PlaylistItem[];
  trackCount?: number;
  updatedAt?: string;
  createdAt?: string;
}

export interface ActiveTrack {
  id: string;
  source: 'local' | 'youtube';
  title: string;
  artist: string;
  album?: string;
  duration: number;
  thumbnail?: string;
  videoId?: string;
  youtubeUrl: string;
  audioSrc?: string;
  lyrics: LyricLine[];
  lyricsSynced: boolean;
  lyricsSource: LyricsSource;
  snippets: CuratedSnippet[];
  closingQuote: string;
}

export function buildCuratedSnippets(lines: LyricLine[]): CuratedSnippet[] {
  const vocalLines = lines.filter((l) => !l.isInstrumental && l.text.trim().length > 0);
  if (vocalLines.length < 3) return [];

  const targetCount = Math.min(4, Math.max(1, Math.floor(vocalLines.length / 4)));
  const snippets: CuratedSnippet[] = [];

  for (let i = 0; i < targetCount; i++) {
    const startIdx = Math.floor((i / targetCount) * Math.max(1, vocalLines.length - 3));
    const slice = vocalLines.slice(startIdx, startIdx + 3);
    if (slice.length === 0) continue;
    const first = slice[0];
    snippets.push({
      id: `auto-snip-${i}`,
      label: `0${i + 1} · ${first.section}`,
      section: first.section,
      timestamp: first.time,
      mood: first.mood,
      lines: slice.map((l) => l.text),
    });
  }

  return snippets;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if (
        (parts[0] === 'embed' || parts[0] === 'shorts') &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}
