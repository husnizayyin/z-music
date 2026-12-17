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

function makeYtmContext(country = 'ID', lang = 'id') {
  const gl = /^[A-Z]{2}$/.test(country.toUpperCase()) ? country.toUpperCase() : 'ID';
  const hl = lang === 'en' ? 'en' : 'id';
  return {
    client: {
      clientName: 'WEB_REMIX',
      clientVersion: '1.20241201.01.00',
      hl,
      gl,
    },
  };
}

const YTM_CONTEXT = makeYtmContext('ID', 'id');

const COUNTRY_CHART_QUERIES: Record<string, string> = {
  ID: 'Top 50 Indonesia hits songs 2025 2026',
  GLOBAL: 'Global Top 50 songs hits billboard',
  US: 'Top 50 USA billboard hot 100 songs',
  JP: 'Top 50 Japan J-Pop hits songs',
  KR: 'Top 50 Korea K-Pop hits songs',
  GB: 'Top 50 UK Official Charts hits songs',
  MY: 'Top 50 Malaysia hits songs',
};

const DAILY_DISCOVER_POOLS: Record<string, string[][]> = {
  ID: [
    ['indie pop indonesia terbaru', 'pop akustik indonesia'],
    ['lagu galau indonesia populer', 'r&b indonesia'],
    ['band indie indonesia santai', 'pop ballad indonesia'],
    ['folk indonesia akustik', 'alternative rock indonesia'],
  ],
  GLOBAL: [
    ['indie pop chill hits', 'bedroom pop acoustic'],
    ['alternative r&b chill', 'dream pop atmospheric'],
    ['acoustic folk indie', 'lo-fi indie vocals'],
    ['synth pop night drive', 'soft pop hits'],
  ],
  US: [
    ['us indie pop hits', 'american acoustic folk'],
    ['r&b soul modern hits', 'alternative indie rock'],
  ],
  JP: [
    ['j-pop chill city pop', 'japanese indie acoustic'],
    ['anime ost ballad', 'j-rock melodic'],
  ],
  KR: [
    ['k-indie acoustic chill', 'k-r&b ballad'],
    ['k-pop soft pop hits', 'korean ost ballad'],
  ],
  GB: [
    ['uk indie rock hits', 'british acoustic pop'],
    ['uk soul r&b chill', 'britpop classics'],
  ],
  MY: [
    ['malaysia indie pop', 'lagu melayu pop hits'],
    ['malaysia acoustic ballad', 'pop nusantara'],
  ],
};

interface MixDefinition {
  id: string;
  key: 'chill' | 'latenight' | 'focus' | 'upbeat';
  queryId: string;
  queryEn: string;
  mood: 'aurora' | 'rain' | 'snow' | 'godrays';
}

const MIX_DEFINITIONS: MixDefinition[] = [
  {
    id: 'mix-chill',
    key: 'chill',
    queryId: 'lagu santai indie pop indonesia akustik',
    queryEn: 'chill indie pop acoustic vibes',
    mood: 'aurora',
  },
  {
    id: 'mix-latenight',
    key: 'latenight',
    queryId: 'lagu malam tenang ballad sedih',
    queryEn: 'late night rain acoustic ballad',
    mood: 'rain',
  },
  {
    id: 'mix-focus',
    key: 'focus',
    queryId: 'dream pop atmospheric shoegaze mellow',
    queryEn: 'dream pop atmospheric soft vocals',
    mood: 'snow',
  },
  {
    id: 'mix-upbeat',
    key: 'upbeat',
    queryId: 'pop indonesia upbeat viral hits',
    queryEn: 'feel good upbeat pop hits',
    mood: 'godrays',
  },
];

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

async function searchYouTubeMusic(
  query: string,
  options?: { country?: string; lang?: string; limit?: number }
): Promise<YtmTrackResult[]> {
  const ctx = makeYtmContext(
    options?.country && options.country !== 'GLOBAL' ? options.country : 'US',
    options?.lang || 'id'
  );
  const res = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: YTM_HEADERS,
    body: JSON.stringify({
      context: ctx,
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

  return results.slice(0, options?.limit ?? 15);
}

// Helper to recursively extract musicResponsiveListItemRenderer or playlistPanelVideoRenderer tracks
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractYtmTracksFromTree(node: any, out: YtmTrackResult[], seen: Set<string>, max = 20) {
  if (!node || out.length >= max) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= max) break;
      extractYtmTracksFromTree(item, out, seen, max);
    }
    return;
  }
  if (typeof node !== 'object') return;

  if (node.playlistPanelVideoRenderer) {
    const r = node.playlistPanelVideoRenderer;
    const videoId: string = r?.videoId || '';
    if (videoId && !seen.has(videoId)) {
      const title: string =
        r?.title?.runs?.map((x: { text: string }) => x.text).join('').trim() || '';
      const rawByline: string =
        r?.longBylineText?.runs?.map((x: { text: string }) => x.text).join('') ||
        r?.shortBylineText?.runs?.map((x: { text: string }) => x.text).join('') ||
        '';
      const bylineParts = rawByline
        .split('•')
        .map((p) => p.trim())
        .filter(Boolean);
      const artist = bylineParts[0] || 'Unknown Artist';
      const album = bylineParts[1] || '';
      const durText: string =
        r?.lengthText?.runs?.map((x: { text: string }) => x.text).join('').trim() || '';
      const durationSec = parseDurationText(durText);
      const thumbs = r?.thumbnail?.thumbnails || [];
      let thumbnail: string = thumbs[thumbs.length - 1]?.url || '';
      if (thumbnail) {
        thumbnail = thumbnail.replace(/=w\d+-h\d+/, '=w240-h240');
      }
      if (title) {
        seen.add(videoId);
        out.push({
          videoId,
          title,
          artist,
          album,
          durationSec,
          durationText: durationSec > 0 ? formatDuration(durationSec) : durText || '—',
          thumbnail: thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
      }
    }
    return;
  }

  if (node.musicResponsiveListItemRenderer) {
    const item = node.musicResponsiveListItemRenderer;
    const videoId: string =
      item?.playlistItemData?.videoId ||
      item?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
        ?.playNavigationEndpoint?.watchEndpoint?.videoId ||
      '';
    if (videoId && !seen.has(videoId)) {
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
        .filter(Boolean)
        .filter((p) => !/^(lagu|song|video|single|ep|\d+\s*(views|tayangan|plays|M|K|rb|jt).*)$/i.test(p));

      let durationSec = 0;
      let durationText = '';
      const maybeDuration = subParts[subParts.length - 1] || '';
      if (/^\d{1,2}[:.]\d{2}([:.]\d{2})?$/.test(maybeDuration)) {
        durationSec = parseDurationText(maybeDuration);
        durationText = formatDuration(durationSec);
        subParts.pop();
      }

      const artist = subParts[0] || 'Unknown Artist';
      const album = subParts[1] || '';
      const thumbs = item?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
      let thumbnail: string = thumbs[thumbs.length - 1]?.url || '';
      if (thumbnail) {
        thumbnail = thumbnail.replace(/=w\d+-h\d+/, '=w240-h240');
      }

      if (title) {
        seen.add(videoId);
        out.push({
          videoId,
          title,
          artist,
          album,
          durationSec,
          durationText: durationText || '—',
          thumbnail: thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
      }
    }
    return;
  }

  for (const val of Object.values(node)) {
    if (out.length >= max) break;
    if (val && typeof val === 'object') {
      extractYtmTracksFromTree(val, out, seen, max);
    }
  }
}

async function fetchTopByCountry(country: string, lang: string): Promise<YtmTrackResult[]> {
  const code = (country || 'ID').toUpperCase();
  const gl = code === 'GLOBAL' ? 'US' : code;

  // Attempt YouTube Music Charts browse first
  try {
    const res = await fetch('https://music.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: YTM_HEADERS,
      body: JSON.stringify({
        context: makeYtmContext(gl, lang),
        browseId: 'FEmusic_charts',
        formData: {
          selectedValues: [code === 'GLOBAL' ? 'ZZ' : gl],
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const tracks: YtmTrackResult[] = [];
      const seen = new Set<string>();
      extractYtmTracksFromTree(data, tracks, seen, 12);
      if (tracks.length >= 4) {
        return tracks;
      }
    }
  } catch {
    // fallback to search
  }

  const fallbackQuery = COUNTRY_CHART_QUERIES[code] || `Top 50 ${code} hits songs`;
  return searchYouTubeMusic(fallbackQuery, { country: gl, lang, limit: 12 });
}

async function fetchDailyDiscover(
  country: string,
  lang: string,
  recentArtists: string[],
  seedOffset = 0
): Promise<YtmTrackResult[]> {
  const code = (country || 'ID').toUpperCase();
  const gl = code === 'GLOBAL' ? 'US' : code;
  const today = new Date();
  const dayHash =
    today.getFullYear() * 1000 +
    (today.getMonth() + 1) * 37 +
    today.getDate() +
    seedOffset;

  const pool = DAILY_DISCOVER_POOLS[code] || DAILY_DISCOVER_POOLS.GLOBAL;
  const selectedQueries = [...pool[Math.abs(dayHash) % pool.length]];

  // Blend in up to 1 recent artist for personalization
  if (recentArtists.length > 0) {
    const pickArtist = recentArtists[Math.abs(dayHash) % recentArtists.length];
    if (pickArtist) {
      selectedQueries.unshift(`${pickArtist} similar songs`);
    }
  }

  const batches = await Promise.all(
    selectedQueries.slice(0, 2).map((q) =>
      searchYouTubeMusic(q, { country: gl, lang, limit: 8 }).catch(() => [])
    )
  );

  const merged: YtmTrackResult[] = [];
  const seen = new Set<string>();
  for (const batch of batches) {
    for (const track of batch) {
      if (!seen.has(track.videoId)) {
        seen.add(track.videoId);
        merged.push(track);
      }
    }
  }

  return merged.slice(0, 10);
}

async function fetchMixedForYou(country: string, lang: string, recentArtists: string[]) {
  const code = (country || 'ID').toUpperCase();
  const gl = code === 'GLOBAL' ? 'US' : code;
  const isId = code === 'ID' || code === 'MY';

  const mixes = await Promise.all(
    MIX_DEFINITIONS.map(async (def, idx) => {
      let query = isId ? def.queryId : def.queryEn;
      if (idx === 0 && recentArtists.length > 0) {
        query = `${recentArtists[0]} ${isId ? 'indie akustik' : 'chill mix'}`;
      }
      const tracks = await searchYouTubeMusic(query, { country: gl, lang, limit: 6 }).catch(
        () => []
      );
      return {
        id: def.id,
        key: def.key,
        mood: def.mood,
        tracks,
      };
    })
  );

  return mixes;
}

async function fetchRelatedTracks(
  videoId: string,
  title: string,
  artist: string,
  country: string,
  excludeIds: Set<string>
): Promise<YtmTrackResult[]> {
  const gl = country && country !== 'GLOBAL' ? country.toUpperCase() : 'ID';
  const tracks: YtmTrackResult[] = [];
  const seen = new Set<string>(excludeIds);
  if (videoId) seen.add(videoId);

  // TIER 1: YouTube Music Radio / Up Next via /youtubei/v1/next
  if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    try {
      const res = await fetch('https://music.youtube.com/youtubei/v1/next?prettyPrint=false', {
        method: 'POST',
        headers: YTM_HEADERS,
        body: JSON.stringify({
          context: makeYtmContext(gl, 'id'),
          videoId,
          playlistId: `RDAMVM${videoId}`,
          isAudioOnly: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        extractYtmTracksFromTree(data, tracks, seen, 10);
      }
    } catch {
      // fall back to search
    }
  }

  // TIER 2: Fallback search by artist / title
  if (tracks.length < 3) {
    const q = artist ? `${cleanTrackString(artist)} songs` : `${cleanTrackString(title)} song`;
    const fallback = await searchYouTubeMusic(q || 'Top Indonesia songs', {
      country: gl,
      limit: 10,
    }).catch(() => []);
    for (const item of fallback) {
      if (!seen.has(item.videoId)) {
        seen.add(item.videoId);
        tracks.push(item);
      }
    }
  }

  return tracks.slice(0, 8);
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
        const country = (parsed.searchParams.get('country') || 'ID').trim();
        const lang = (parsed.searchParams.get('lang') || 'id').trim();
        if (!q) {
          return sendJson(res, 200, { results: [] });
        }
        const results = await searchYouTubeMusic(q, { country, lang });
        return sendJson(res, 200, { results });
      }

      if (parsed.pathname === '/api/ytm/charts') {
        const country = (parsed.searchParams.get('country') || 'ID').trim();
        const lang = (parsed.searchParams.get('lang') || 'id').trim();
        const results = await fetchTopByCountry(country, lang);
        return sendJson(res, 200, { country: country.toUpperCase(), results });
      }

      if (parsed.pathname === '/api/ytm/discover') {
        const country = (parsed.searchParams.get('country') || 'ID').trim();
        const lang = (parsed.searchParams.get('lang') || 'id').trim();
        const artistsParam = (parsed.searchParams.get('artists') || '').trim();
        const seed = Number(parsed.searchParams.get('seed') || '0') || 0;
        const recentArtists = artistsParam
          ? artistsParam.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        const results = await fetchDailyDiscover(country, lang, recentArtists, seed);
        return sendJson(res, 200, { results });
      }

      if (parsed.pathname === '/api/ytm/mixes') {
        const country = (parsed.searchParams.get('country') || 'ID').trim();
        const lang = (parsed.searchParams.get('lang') || 'id').trim();
        const artistsParam = (parsed.searchParams.get('artists') || '').trim();
        const recentArtists = artistsParam
          ? artistsParam.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        const mixes = await fetchMixedForYou(country, lang, recentArtists);
        return sendJson(res, 200, { mixes });
      }

      if (parsed.pathname === '/api/ytm/related') {
        const videoId = (parsed.searchParams.get('videoId') || '').trim();
        const title = (parsed.searchParams.get('title') || '').trim();
        const artist = (parsed.searchParams.get('artist') || '').trim();
        const country = (parsed.searchParams.get('country') || 'ID').trim();
        const excludeParam = (parsed.searchParams.get('exclude') || '').trim();
        const excludeIds = new Set(
          excludeParam ? excludeParam.split(',').map((s) => s.trim()).filter(Boolean) : []
        );
        const results = await fetchRelatedTracks(videoId, title, artist, country, excludeIds);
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
