import type { LyricLine, LyricsSource, Track, WeatherScene } from '@/shared/types/domain';
import { fetchYtmLyrics } from '@/features/discovery/ytmService';
import { DUNIA_YANG_NANTI_LYRICS } from './localLyrics';

interface LrcLibItem {
  id?: number;
  trackName?: string;
  artistName?: string;
  duration?: number;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

const MOODS: WeatherScene[] = ['aurora', 'rain', 'snow', 'godrays'];

function moodForProgress(ratio: number): WeatherScene {
  if (ratio < 0.28) return MOODS[0];
  if (ratio < 0.56) return MOODS[1];
  if (ratio < 0.80) return MOODS[2];
  return MOODS[3];
}

function parseLrc(lrcText: string, durationSec: number): LyricLine[] {
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
  const raw: Array<{ time: number; text: string }> = [];

  for (const line of lrcText.split(/\r?\n/)) {
    const match = line.match(regex);
    if (!match) continue;
    const mins = parseInt(match[1], 10);
    const secs = parseInt(match[2], 10);
    const frac = match[3] ? parseInt(match[3].padEnd(3, '0').slice(0, 3), 10) / 1000 : 0;
    const time = mins * 60 + secs + frac;
    const text = match[4].trim();
    if (text.length > 0) {
      raw.push({ time, text });
    }
  }

  raw.sort((a, b) => a.time - b.time);
  const totalDur = Math.max(durationSec, raw[raw.length - 1]?.time ?? 180, 1);

  return raw.map((item, idx) => {
    const nextTime = raw[idx + 1]?.time ?? Math.max(item.time + 4.5, totalDur);
    return {
      id: `lrc-${idx}`,
      time: item.time,
      endTime: Math.max(item.time + 0.8, nextTime),
      text: item.text,
      section: '',
      mood: moodForProgress(item.time / totalDur),
      highlight: idx % 5 === 3,
    };
  });
}

function parsePlainLyrics(plainText: string, durationSec: number): LyricLine[] {
  const lines = plainText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[.*\]$/.test(l));

  if (lines.length === 0) return [];
  const span = Math.max(durationSec - 12, lines.length * 3);
  const step = span / lines.length;

  return lines.map((text, idx) => {
    const time = 6 + idx * step;
    return {
      id: `plain-${idx}`,
      time,
      endTime: time + step,
      text,
      section: '',
      mood: moodForProgress(idx / lines.length),
    };
  });
}

export async function fetchLyricsForTrack(track: Track): Promise<{
  lyrics: LyricLine[];
  synced: boolean;
  source: LyricsSource;
}> {
  if (
    track.id === 'local-dunia-yang-nanti' ||
    (track.title.toLowerCase().includes('dunia yang nanti') &&
      track.artist.toLowerCase().includes('raim'))
  ) {
    return {
      lyrics: DUNIA_YANG_NANTI_LYRICS,
      synced: true,
      source: 'local-vtt',
    };
  }

  const cleanTitle = track.title
    .replace(/\s*\((?:official|lyric|audio|video|mv|hd|4k)[^)]*\)/gi, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .trim();
  const cleanArtist = track.artist.split(/[,&·•]|feat\.?|ft\.?/i)[0].trim();

  try {
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    });
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { 'User-Agent': 'ZMusicMobile/1.0' },
    });
    if (res.ok) {
      const data = (await res.json()) as LrcLibItem;
      if (data.syncedLyrics) {
        const parsed = parseLrc(data.syncedLyrics, track.durationSec || data.duration || 200);
        if (parsed.length > 0) {
          return { lyrics: parsed, synced: true, source: 'lrclib-exact' };
        }
      }
      if (data.plainLyrics) {
        const parsed = parsePlainLyrics(data.plainLyrics, track.durationSec || data.duration || 200);
        if (parsed.length > 0) {
          return { lyrics: parsed, synced: false, source: 'lrclib-plain' };
        }
      }
    }
  } catch {
    // fall through to search
  }

  try {
    const q = encodeURIComponent(`${cleanTitle} ${cleanArtist}`);
    const res = await fetch(`https://lrclib.net/api/search?q=${q}`, {
      headers: { 'User-Agent': 'ZMusicMobile/1.0' },
    });
    if (res.ok) {
      const items = (await res.json()) as LrcLibItem[];
      if (Array.isArray(items) && items.length > 0) {
        const syncedMatch = items.find((item) => Boolean(item.syncedLyrics));
        if (syncedMatch?.syncedLyrics) {
          const parsed = parseLrc(
            syncedMatch.syncedLyrics,
            track.durationSec || syncedMatch.duration || 200
          );
          if (parsed.length > 0) {
            return { lyrics: parsed, synced: true, source: 'lrclib-synced' };
          }
        }
        const plainMatch = items.find((item) => Boolean(item.plainLyrics));
        if (plainMatch?.plainLyrics) {
          const parsed = parsePlainLyrics(
            plainMatch.plainLyrics,
            track.durationSec || plainMatch.duration || 200
          );
          if (parsed.length > 0) {
            return { lyrics: parsed, synced: false, source: 'lrclib-plain' };
          }
        }
      }
    }
  } catch {
    // ignore
  }

  // Fallback to YouTube Music lyrics via youtubei.js
  if (track.videoId) {
    try {
      const ytmPlain = await fetchYtmLyrics(track.videoId);
      if (ytmPlain) {
        const parsed = parsePlainLyrics(ytmPlain, track.durationSec || 200);
        if (parsed.length > 0) {
          return { lyrics: parsed, synced: false, source: 'lrclib-plain' };
        }
      }
    } catch {
      // ignore
    }
  }

  return { lyrics: [], synced: false, source: 'none' };
}
