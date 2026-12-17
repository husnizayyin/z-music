import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

interface YtmTrackResult {
  videoId: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  durationText: string;
  thumbnail: string;
}

interface ParsedLyricLine {
  id: string;
  time: number;
  endTime: number;
  text: string;
  section: string;
  mood: 'aurora' | 'rain' | 'snow' | 'godrays';
  isInstrumental?: boolean;
  highlight?: boolean;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseDurationText(text: string): number {
  const cleaned = text.trim().replace(/\./g, ':');
  const parts = cleaned.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

async function searchYouTubeMusic(query: string): Promise<YtmTrackResult[]> {
  const res = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Origin: 'https://music.youtube.com',
      Referer: 'https://music.youtube.com/',
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'WEB_REMIX',
          clientVersion: '1.20241201.01.00',
          hl: 'id',
          gl: 'ID',
        },
      },
      query,
      // Filter: Songs on YouTube Music
      params: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV',
    }),
  });

  if (!res.ok) {
    throw new Error(`YouTube Music search failed (${res.status})`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json();
  const tabs = data?.contents?.tabbedSearchResultsRenderer?.tabs || [];
  const sections = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

  const results: YtmTrackResult[] = [];
  const seen = new Set<string>();

  for (const s of sections) {
    const shelf = s?.musicShelfRenderer;
    if (!shelf?.contents) continue;

    for (const c of shelf.contents) {
      const item = c?.musicResponsiveListItemRenderer;
      if (!item) continue;

      const videoId: string =
        item?.playlistItemData?.videoId ||
        item?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
          ?.playNavigationEndpoint?.watchEndpoint?.videoId ||
        '';

      if (!videoId || seen.has(videoId)) continue;

      const cols = item?.flexColumns || [];
      const title: string =
        cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs
          ?.map((r: { text: string }) => r.text)
          .join('')
          .trim() || '';

      const rawSubRuns: string[] =
        cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map(
          (r: { text: string }) => r.text
        ) || [];

      const subParts = rawSubRuns
        .join('')
        .split('•')
        .map((p) => p.trim())
        .filter(Boolean);

      // Filter out leading "Lagu" / "Song" / "Video" labels if present
      const cleanParts = subParts.filter(
        (p) => !/^(lagu|song|video|single|ep)$/i.test(p)
      );

      let durationSec = 0;
      let durationText = '';
      const maybeDuration = cleanParts[cleanParts.length - 1] || '';
      if (/^\d{1,2}[:.]\d{2}([:.]\d{2})?$/.test(maybeDuration)) {
        durationSec = parseDurationText(maybeDuration);
        durationText = formatDuration(durationSec);
        cleanParts.pop();
      }

      const artist = cleanParts[0] || 'Unknown Artist';
      const album = cleanParts[1] || '';

      const thumbs = item?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
      let thumbnail: string = thumbs[thumbs.length - 1]?.url || '';
      if (thumbnail) {
        thumbnail = thumbnail.replace(/=w\d+-h\d+/, '=w240-h240');
      }

      if (title) {
        seen.add(videoId);
        results.push({
          videoId,
          title,
          artist,
          album,
          durationSec,
          durationText: durationText || '—',
          thumbnail,
        });
      }
    }
  }

  return results.slice(0, 15);
}

async function resolveVideoMetadata(videoId: string): Promise<YtmTrackResult | null> {
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`
  )}&format=json`;
  const res = await fetch(oembedUrl);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
  };
  const rawTitle = data.title || 'Untitled Track';
  const rawAuthor = (data.author_name || 'YouTube Music').replace(/\s*-\s*Topic$/i, '');

  // If title looks like "Artist - Song Title", split cleanly
  let artist = rawAuthor;
  let title = rawTitle;
  if (rawTitle.includes(' - ')) {
    const [left, ...rest] = rawTitle.split(' - ');
    const right = rest.join(' - ').replace(/\s*\((official|lyric|audio|mv|music video).*?\)/gi, '').trim();
    if (left && right) {
      artist = left.trim();
      title = right;
    }
  }

  return {
    videoId,
    title,
    artist,
    album: 'YouTube Music',
    durationSec: 0,
    durationText: '—',
    thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

function cleanTrackString(str: string): string {
  return str
    .replace(/\s*\((feat\.|ft\.|official|lyric|audio|live|acoustic|remaster|version).*?\)/gi, '')
    .replace(/\s*\[.*?\]/g, '')
    .replace(/\s*-\s*Topic$/i, '')
    .trim();
}

function parseLrcToTimeline(
  lrc: string,
  title: string,
  artist: string,
  totalDuration: number
): ParsedLyricLine[] {
  const lineRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
  const rawEntries: { time: number; text: string }[] = [];

  for (const rawLine of lrc.split('\n')) {
    const match = rawLine.match(lineRegex);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const frac = match[3] ? Number(match[3].padEnd(3, '0')) / 1000 : 0;
    const time = mins * 60 + secs + frac;
    const text = match[4].trim();
    if (text) {
      rawEntries.push({ time, text });
    }
  }

  if (rawEntries.length === 0) return [];

  rawEntries.sort((a, b) => a.time - b.time);

  const moods: Array<'aurora' | 'rain' | 'snow' | 'godrays'> = [
    'aurora',
    'rain',
    'snow',
    'godrays',
  ];
  const sectionLabels = ['Verse 1', 'Pre-Chorus', 'Chorus', 'Bridge', 'Chorus II', 'Outro'];

  const lines: ParsedLyricLine[] = [];

  // Add intro if first line starts after 3s
  if (rawEntries[0].time > 3) {
    lines.push({
      id: 'intro',
      time: 0,
      endTime: rawEntries[0].time,
      text: `${title} — ${artist}`,
      section: 'Intro',
      mood: 'aurora',
      isInstrumental: true,
    });
  }

  const total = rawEntries.length;
  for (let i = 0; i < total; i++) {
    const entry = rawEntries[i];
    const nextTime =
      i < total - 1
        ? rawEntries[i + 1].time
        : Math.max(entry.time + 5, totalDuration || entry.time + 6);

    const progress = i / Math.max(1, total - 1);
    const secIdx = Math.min(
      sectionLabels.length - 1,
      Math.floor(progress * sectionLabels.length)
    );
    const moodIdx = Math.min(moods.length - 1, Math.floor(progress * moods.length));

    lines.push({
      id: `lrc-${i}`,
      time: entry.time,
      endTime: nextTime,
      text: entry.text,
      section: sectionLabels[secIdx],
      mood: moods[moodIdx],
      highlight: i > 0 && i % 5 === 0,
    });
  }

  return lines;
}

function parsePlainLyricsToTimeline(
  plain: string,
  title: string,
  artist: string,
  totalDuration: number
): ParsedLyricLine[] {
  const rawLines = plain
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[.*\]$/.test(l));

  if (rawLines.length === 0) return [];

  const dur = totalDuration > 30 ? totalDuration : Math.max(180, rawLines.length * 4.5);
  const startOffset = Math.min(12, dur * 0.06);
  const usable = Math.max(30, dur - startOffset - 8);
  const step = usable / rawLines.length;

  const moods: Array<'aurora' | 'rain' | 'snow' | 'godrays'> = [
    'aurora',
    'rain',
    'snow',
    'godrays',
  ];
  const sectionLabels = ['Verse 1', 'Pre-Chorus', 'Chorus', 'Bridge', 'Outro'];

  const lines: ParsedLyricLine[] = [
    {
      id: 'intro',
      time: 0,
      endTime: startOffset,
      text: `${title} — ${artist}`,
      section: 'Intro',
      mood: 'aurora',
      isInstrumental: true,
    },
  ];

  for (let i = 0; i < rawLines.length; i++) {
    const time = startOffset + i * step;
    const progress = i / Math.max(1, rawLines.length - 1);
    const secIdx = Math.min(sectionLabels.length - 1, Math.floor(progress * sectionLabels.length));
    const moodIdx = Math.min(moods.length - 1, Math.floor(progress * moods.length));

    lines.push({
      id: `plain-${i}`,
      time,
      endTime: time + step,
      text: rawLines[i],
      section: sectionLabels[secIdx],
      mood: moods[moodIdx],
      highlight: i > 0 && i % 5 === 0,
    });
  }

  return lines;
}

async function fetchSyncedLyrics(title: string, artist: string, durationSec: number) {
  const cleanTitle = cleanTrackString(title);
  const cleanArtist = cleanTrackString(artist);

  // Try exact LRCLIB search with artist + title first, then title only
  const queries = [
    `track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(cleanArtist)}`,
    `q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`,
    `q=${encodeURIComponent(cleanTitle)}`,
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let bestCandidate: any = null;

  for (const qs of queries) {
    try {
      const res = await fetch(`https://lrclib.net/api/search?${qs}`, {
        headers: { 'User-Agent': 'LyricsShowcase/1.0 (https://github.com)' },
      });
      if (!res.ok) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items: any[] = await res.json();
      if (!Array.isArray(items) || items.length === 0) continue;

      // Prefer items that have syncedLyrics and closest duration
      const withSynced = items.filter((it) => typeof it.syncedLyrics === 'string' && it.syncedLyrics.trim());
      if (withSynced.length > 0) {
        if (durationSec > 0) {
          withSynced.sort(
            (a, b) =>
              Math.abs((a.duration || 0) - durationSec) - Math.abs((b.duration || 0) - durationSec)
          );
        }
        bestCandidate = withSynced[0];
        break;
      }

      if (!bestCandidate) {
        const withPlain = items.filter((it) => typeof it.plainLyrics === 'string' && it.plainLyrics.trim());
        if (withPlain.length > 0) {
          bestCandidate = withPlain[0];
        }
      }
    } catch {
      // continue to next fallback query
    }
  }

  if (!bestCandidate) {
    return {
      synced: false,
      source: 'none',
      lines: [
        {
          id: 'fallback-0',
          time: 0,
          endTime: durationSec || 210,
          text: `${title} — ${artist}`,
          section: 'Now Playing',
          mood: 'aurora' as const,
          isInstrumental: true,
        },
      ],
    };
  }

  if (bestCandidate.syncedLyrics) {
    const lines = parseLrcToTimeline(
      bestCandidate.syncedLyrics,
      title,
      artist,
      durationSec || bestCandidate.duration || 210
    );
    return { synced: true, source: 'lrclib-synced', lines };
  }

  if (bestCandidate.plainLyrics) {
    const lines = parsePlainLyricsToTimeline(
      bestCandidate.plainLyrics,
      title,
      artist,
      durationSec || bestCandidate.duration || 210
    );
    return { synced: false, source: 'lrclib-plain', lines };
  }

  return { synced: false, source: 'none', lines: [] };
}

function attachMiddleware(server: ViteDevServer) {
  server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
    const urlStr = req.url || '';
    if (!urlStr.startsWith('/api/ytm/')) {
      return next();
    }

    try {
      const parsed = new URL(urlStr, 'http://localhost');

      if (parsed.pathname === '/api/ytm/search') {
        const q = (parsed.searchParams.get('q') || '').trim();
        if (!q) {
          return sendJson(res, 200, { results: [] });
        }
        const results = await searchYouTubeMusic(q);
        return sendJson(res, 200, { results });
      }

      if (parsed.pathname === '/api/ytm/track') {
        const videoId = (parsed.searchParams.get('videoId') || '').trim();
        if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
          return sendJson(res, 400, { error: 'Invalid YouTube video ID' });
        }
        const track = await resolveVideoMetadata(videoId);
        if (!track) {
          return sendJson(res, 404, { error: 'Track not found' });
        }
        return sendJson(res, 200, { track });
      }

      if (parsed.pathname === '/api/ytm/lyrics') {
        const title = (parsed.searchParams.get('title') || '').trim();
        const artist = (parsed.searchParams.get('artist') || '').trim();
        const duration = Number(parsed.searchParams.get('duration') || '0');
        if (!title) {
          return sendJson(res, 400, { error: 'Missing title parameter' });
        }
        const data = await fetchSyncedLyrics(title, artist, duration);
        return sendJson(res, 200, data);
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal error';
      return sendJson(res, 500, { error: message });
    }
  });
}

export function ytmApiPlugin(): Plugin {
  return {
    name: 'ytm-api-middleware',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server as unknown as ViteDevServer);
    },
  };
}
