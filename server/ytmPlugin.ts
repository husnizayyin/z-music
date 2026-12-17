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

const YTM_HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Origin: 'https://music.youtube.com',
  Referer: 'https://music.youtube.com/',
};

const YTM_CONTEXT = {
  client: {
    clientName: 'WEB_REMIX',
    clientVersion: '1.20241201.01.00',
    hl: 'id',
    gl: 'ID',
  },
};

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
    headers: YTM_HEADERS,
    body: JSON.stringify({
      context: YTM_CONTEXT,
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

  let artist = rawAuthor;
  let title = rawTitle;
  if (rawTitle.includes(' - ')) {
    const [left, ...rest] = rawTitle.split(' - ');
    const right = rest
      .join(' - ')
      .replace(/\s*\((official|lyric|audio|mv|music video).*?\)/gi, '')
      .trim();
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
    .replace(/\s*\((feat\.|ft\.|official|lyric|lirik|audio|live|acoustic|remaster|version|mv|video).*?\)/gi, '')
    .replace(/\s*\[.*?\]/g, '')
    .replace(/\s*-\s*Topic$/i, '')
    .trim();
}

function normalizeTokens(str: string): string[] {
  return cleanTrackString(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function tokenOverlapRatio(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setB = new Set(b);
  let matches = 0;
  for (const tok of a) {
    if (setB.has(tok)) matches++;
  }
  return matches / a.length;
}

/**
 * Scores an LRCLIB candidate strictly against requested title, artist, and duration.
 * Returns -1 if candidate is clearly a different song or wrong artist.
 */
function scoreLrcCandidate(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  candidate: any,
  reqTitle: string,
  reqArtist: string,
  reqDuration: number
): number {
  const candTitle = String(candidate.trackName || '');
  const candArtist = String(candidate.artistName || '');
  const candDur = Number(candidate.duration || 0);

  const reqTitleToks = normalizeTokens(reqTitle);
  const candTitleToks = normalizeTokens(candTitle);
  const reqArtistToks = normalizeTokens(reqArtist);
  const candArtistToks = normalizeTokens(candArtist);

  // Title overlap (both directions to prevent short title false positives)
  const titleRecall = tokenOverlapRatio(reqTitleToks, candTitleToks);
  const titlePrecision = tokenOverlapRatio(candTitleToks, reqTitleToks);
  const titleScore = titleRecall * 0.7 + titlePrecision * 0.3;

  // Reject if title doesn't sufficiently match
  if (titleRecall < 0.65) return -1;

  // Artist check: allow artist match either in artistName or embedded in trackName
  const combinedCandArtistToks = [...candArtistToks, ...candTitleToks];
  const artistRecall = tokenOverlapRatio(reqArtistToks, combinedCandArtistToks);

  // If we have an artist name, require at least one artist token to match
  if (reqArtistToks.length > 0 && artistRecall === 0) {
    return -1;
  }

  // Duration proximity check
  let durScore = 15;
  if (reqDuration > 0 && candDur > 0) {
    const diff = Math.abs(candDur - reqDuration);
    if (diff > 20) return -1; // Clearly a different edit / remix / wrong song
    if (diff <= 3) durScore = 25;
    else if (diff <= 7) durScore = 18;
    else if (diff <= 12) durScore = 10;
    else durScore = 2;
  }

  const hasSynced = typeof candidate.syncedLyrics === 'string' && candidate.syncedLyrics.trim().length > 0;
  const hasPlain = typeof candidate.plainLyrics === 'string' && candidate.plainLyrics.trim().length > 0;
  if (!hasSynced && !hasPlain) return -1;

  let score = titleScore * 50 + artistRecall * 30 + durScore + (hasSynced ? 25 : 0);

  // Slight penalty if candidate is karaoke / instrumental / sped up when not requested
  const lowerCand = `${candTitle} ${candArtist}`.toLowerCase();
  const lowerReq = `${reqTitle} ${reqArtist}`.toLowerCase();
  for (const bad of ['karaoke', 'sped up', 'slowed', 'remix', 'instrumental', 'cover']) {
    if (lowerCand.includes(bad) && !lowerReq.includes(bad)) {
      score -= 35;
    }
  }

  return score;
}

/**
 * Fetches YouTube Music's own native lyrics directly from the videoId (100% track-accurate fallback).
 */
async function fetchYtmNativeLyrics(videoId: string): Promise<string | null> {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
  try {
    const nextRes = await fetch('https://music.youtube.com/youtubei/v1/next?prettyPrint=false', {
      method: 'POST',
      headers: YTM_HEADERS,
      body: JSON.stringify({
        context: YTM_CONTEXT,
        videoId,
        isAudioOnly: true,
      }),
    });
    if (!nextRes.ok) return null;
    const nextText = await nextRes.text();
    const match = nextText.match(/"browseId":"(MPLYt[^"]+)"/);
    if (!match?.[1]) return null;

    const browseRes = await fetch('https://music.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: YTM_HEADERS,
      body: JSON.stringify({
        context: YTM_CONTEXT,
        browseId: match[1],
      }),
    });
    if (!browseRes.ok) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const browseJson: any = await browseRes.json();
    const shelf =
      browseJson?.contents?.sectionListRenderer?.contents?.[0]?.musicDescriptionShelfRenderer;
    const lyricsText: string =
      shelf?.description?.runs?.map((r: { text: string }) => r.text).join('') || '';
    return lyricsText.trim() || null;
  } catch {
    return null;
  }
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
    if (text && !/^♪+$/.test(text)) {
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
  const startOffset = Math.min(14, dur * 0.07);
  const usable = Math.max(30, dur - startOffset - 10);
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

async function fetchAccurateLyrics(
  title: string,
  artist: string,
  durationSec: number,
  videoId: string
) {
  const cleanTitle = cleanTrackString(title);
  const cleanArtist = cleanTrackString(artist);
  const lrcHeaders = { 'User-Agent': 'LyricsShowcase/2.0 (https://github.com)' };

  // TIER 1: LRCLIB exact /api/get endpoint (highest precision when duration matches)
  if (cleanTitle && cleanArtist) {
    try {
      const getParams = new URLSearchParams({
        track_name: cleanTitle,
        artist_name: cleanArtist,
      });
      if (durationSec > 0) getParams.set('duration', String(Math.round(durationSec)));

      const exactRes = await fetch(`https://lrclib.net/api/get?${getParams.toString()}`, {
        headers: lrcHeaders,
      });
      if (exactRes.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const exact: any = await exactRes.json();
        if (exact?.syncedLyrics) {
          return {
            synced: true,
            source: 'lrclib-exact',
            lines: parseLrcToTimeline(
              exact.syncedLyrics,
              title,
              artist,
              durationSec || exact.duration || 210
            ),
          };
        }
      }
    } catch {
      // fall through to Tier 2
    }
  }

  // TIER 2: LRCLIB scored search with strict title + artist + duration validation
  const searchQueries = [
    `track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(cleanArtist)}`,
    `q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`,
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let bestCandidate: { item: any; score: number } | null = null;

  for (const qs of searchQueries) {
    try {
      const res = await fetch(`https://lrclib.net/api/search?${qs}`, { headers: lrcHeaders });
      if (!res.ok) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items: any[] = await res.json();
      if (!Array.isArray(items) || items.length === 0) continue;

      for (const item of items) {
        const sc = scoreLrcCandidate(item, cleanTitle, cleanArtist, durationSec);
        if (sc >= 65 && (!bestCandidate || sc > bestCandidate.score)) {
          bestCandidate = { item, score: sc };
        }
      }
      if (bestCandidate && bestCandidate.item.syncedLyrics) break;
    } catch {
      // continue
    }
  }

  if (bestCandidate?.item?.syncedLyrics) {
    return {
      synced: true,
      source: 'lrclib-synced',
      lines: parseLrcToTimeline(
        bestCandidate.item.syncedLyrics,
        title,
        artist,
        durationSec || bestCandidate.item.duration || 210
      ),
    };
  }

  // TIER 3: YouTube Music Native Lyrics (100% tied to the exact videoId!)
  if (videoId) {
    const ytmLyrics = await fetchYtmNativeLyrics(videoId);
    if (ytmLyrics) {
      return {
        synced: false,
        source: 'ytm-native',
        lines: parsePlainLyricsToTimeline(ytmLyrics, title, artist, durationSec || 210),
      };
    }
  }

  // TIER 4: Strict-matched LRCLIB plain lyrics fallback
  if (bestCandidate?.item?.plainLyrics) {
    return {
      synced: false,
      source: 'lrclib-plain',
      lines: parsePlainLyricsToTimeline(
        bestCandidate.item.plainLyrics,
        title,
        artist,
        durationSec || bestCandidate.item.duration || 210
      ),
    };
  }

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
        const videoId = (parsed.searchParams.get('videoId') || '').trim();
        if (!title) {
          return sendJson(res, 400, { error: 'Missing title parameter' });
        }
        const data = await fetchAccurateLyrics(title, artist, duration, videoId);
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
