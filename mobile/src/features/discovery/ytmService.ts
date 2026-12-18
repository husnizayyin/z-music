import type { CountryCode, CuratedMix, Language, Track, WeatherScene } from '@/shared/types/domain';
import { LOCAL_FEATURED_TRACK, STARTER_TRACKS } from '@/features/lyrics/localLyrics';

const YTM_HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Origin: 'https://music.youtube.com',
  Referer: 'https://music.youtube.com/',
};

const COUNTRY_CHART_QUERIES: Record<CountryCode, string> = {
  ID: 'Top 50 Indonesia hits songs 2025 2026',
  GLOBAL: 'Global Top 50 songs hits billboard',
  US: 'Top 50 USA billboard hot 100 songs',
  JP: 'Top 50 Japan J-Pop hits songs',
  KR: 'Top 50 Korea K-Pop hits songs',
  GB: 'Top 50 UK Official Charts hits songs',
  MY: 'Top 50 Malaysia hits songs',
};

const DAILY_DISCOVER_POOLS: Record<CountryCode, string[]> = {
  ID: [
    'indie pop indonesia terbaru',
    'pop akustik indonesia',
    'lagu galau indonesia populer',
    'band indie indonesia santai',
  ],
  GLOBAL: [
    'indie pop chill hits',
    'bedroom pop acoustic',
    'dream pop atmospheric',
    'alternative r&b chill',
  ],
  US: ['us indie pop hits', 'american acoustic folk', 'r&b soul modern hits'],
  JP: ['j-pop chill city pop', 'japanese indie acoustic', 'anime ost ballad'],
  KR: ['k-indie acoustic chill', 'k-r&b ballad', 'k-pop soft pop hits'],
  GB: ['uk indie rock hits', 'british acoustic pop', 'uk soul r&b chill'],
  MY: ['malaysia indie pop', 'lagu melayu pop hits', 'malaysia acoustic ballad'],
};

const MIX_DEFS: Array<{
  id: string;
  key: 'chill' | 'latenight' | 'focus' | 'upbeat';
  queryId: string;
  queryEn: string;
  mood: WeatherScene;
}> = [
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
    queryId: 'dream pop atmospheric mellow',
    queryEn: 'dream pop atmospheric soft vocals',
    mood: 'snow',
  },
  {
    id: 'mix-upbeat',
    key: 'upbeat',
    queryId: 'lagu viral indonesia pop hits 2025',
    queryEn: 'upbeat viral pop hits',
    mood: 'godrays',
  },
];

function parseDurationText(text: string): number {
  const parts = text.split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

interface YtmFlexRun {
  text?: string;
}

interface YtmFlexColumn {
  musicResponsiveListItemFlexColumnRenderer?: {
    text?: { runs?: YtmFlexRun[] };
  };
}

interface YtmListItemRenderer {
  playlistItemData?: { videoId?: string };
  overlay?: {
    musicItemThumbnailOverlayRenderer?: {
      content?: {
        musicPlayButtonRenderer?: {
          playNavigationEndpoint?: { watchEndpoint?: { videoId?: string } };
        };
      };
    };
  };
  thumbnail?: {
    musicThumbnailRenderer?: {
      thumbnail?: { thumbnails?: Array<{ url?: string }> };
    };
  };
  flexColumns?: YtmFlexColumn[];
}

function collectListItems(node: unknown, out: YtmListItemRenderer[] = []): YtmListItemRenderer[] {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) collectListItems(item, out);
    return out;
  }
  const obj = node as Record<string, unknown>;
  if (obj.musicResponsiveListItemRenderer && typeof obj.musicResponsiveListItemRenderer === 'object') {
    out.push(obj.musicResponsiveListItemRenderer as YtmListItemRenderer);
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') collectListItems(val, out);
  }
  return out;
}

export async function searchYtmTracks(
  query: string,
  country: CountryCode = 'ID',
  lang: Language = 'id',
  limit = 16
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const gl = country === 'GLOBAL' ? 'US' : country;
  const hl = lang === 'en' ? 'en' : 'id';

  try {
    const res = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: YTM_HEADERS,
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: '1.20241201.01.00',
            hl,
            gl,
          },
        },
        query: trimmed,
        params: 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D',
      }),
    });

    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    const renderers = collectListItems(data);
    const seen = new Set<string>();
    const results: Track[] = [];

    for (const item of renderers) {
      const videoId =
        item.playlistItemData?.videoId ??
        item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
          ?.playNavigationEndpoint?.watchEndpoint?.videoId;
      if (!videoId || seen.has(videoId)) continue;
      seen.add(videoId);

      const cols = item.flexColumns ?? [];
      const titleRuns = cols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
      const metaRuns = cols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];

      const title = titleRuns.map((r) => r.text ?? '').join('').trim();
      if (!title) continue;

      const metaTexts = metaRuns
        .map((r) => (r.text ?? '').trim())
        .filter((t) => t.length > 0 && t !== '•' && t !== '·');

      let durationText = '3:30';
      let durationSec = 210;
      const nonDuration: string[] = [];

      for (const part of metaTexts) {
        if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(part)) {
          durationText = part;
          durationSec = parseDurationText(part);
        } else if (!/^(song|lagu|video|\d+[\d.,]*\s*(views|plays|x ditonton))$/i.test(part)) {
          nonDuration.push(part);
        }
      }

      const artist = nonDuration[0] ?? 'Unknown Artist';
      const album = nonDuration[1] ?? '';
      const thumbs = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ?? [];
      const rawThumb = thumbs[thumbs.length - 1]?.url;
      const thumbnail = rawThumb
        ? rawThumb.replace(/w\d+-h\d+/, 'w544-h544')
        : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      results.push({
        id: `yt-${videoId}`,
        source: 'youtube',
        videoId,
        title,
        artist,
        album,
        durationSec,
        durationText,
        thumbnail,
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch {
    return [];
  }
}

export async function fetchCountryCharts(
  country: CountryCode,
  lang: Language
): Promise<Track[]> {
  const query = COUNTRY_CHART_QUERIES[country] ?? COUNTRY_CHART_QUERIES.ID;
  const tracks = await searchYtmTracks(query, country, lang, 18);
  if (tracks.length === 0) {
    return STARTER_TRACKS;
  }
  const hasLocal = tracks.some((t) => t.videoId === LOCAL_FEATURED_TRACK.videoId);
  return country === 'ID' && !hasLocal ? [LOCAL_FEATURED_TRACK, ...tracks] : tracks;
}

export async function fetchDailyDiscover(
  country: CountryCode,
  lang: Language,
  seed = 0
): Promise<Track[]> {
  const pool = DAILY_DISCOVER_POOLS[country] ?? DAILY_DISCOVER_POOLS.ID;
  const query = pool[seed % pool.length];
  const tracks = await searchYtmTracks(query, country, lang, 14);
  return tracks.length > 0 ? tracks : STARTER_TRACKS;
}

export async function fetchCuratedMixes(lang: Language): Promise<CuratedMix[]> {
  const settled = await Promise.all(
    MIX_DEFS.map(async (def) => {
      const q = lang === 'id' ? def.queryId : def.queryEn;
      const tracks = await searchYtmTracks(q, lang === 'id' ? 'ID' : 'GLOBAL', lang, 10);
      return {
        id: def.id,
        key: def.key,
        mood: def.mood,
        tracks: tracks.length > 0 ? tracks : STARTER_TRACKS,
      };
    })
  );
  return settled;
}

interface InnerTubeFormat {
  url?: string;
  mimeType?: string;
  bitrate?: number;
}

interface InnerTubePlayerResponse {
  streamingData?: {
    adaptiveFormats?: InnerTubeFormat[];
    formats?: InnerTubeFormat[];
  };
}

/**
 * Resolves a direct playable audio stream URL for AndroidX Media3 ExoPlayer.
 * Tries YouTube InnerTube Android Music / iOS clients first, then Piped API instances.
 */
export async function resolvePlayableAudioUri(track: Track): Promise<string | null> {
  if (track.source === 'local' && track.audioUri) {
    return track.audioUri;
  }
  if (!track.videoId) return null;

  const videoId = track.videoId;

  // 1. InnerTube Android VR / iOS client (returns direct audio/mp4 or audio/webm URLs without signature cipher)
  const clients = [
    {
      clientName: 'IOS',
      clientVersion: '20.03.02',
      deviceModel: 'iPhone16,2',
      userAgent: 'com.google.ios.youtube/20.03.02 (iPhone16,2; U; CPU iOS 18_2 like Mac OS X;)',
    },
    {
      clientName: 'ANDROID_VR',
      clientVersion: '1.60.19',
      deviceModel: 'Quest 3',
      userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    },
  ];

  for (const client of clients) {
    try {
      const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': client.userAgent,
        },
        body: JSON.stringify({
          videoId,
          context: {
            client: {
              clientName: client.clientName,
              clientVersion: client.clientVersion,
              deviceModel: client.deviceModel,
              hl: 'en',
              gl: 'US',
            },
          },
          contentCheckOk: true,
          racyCheckOk: true,
        }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as InnerTubePlayerResponse;
      const adaptive = data.streamingData?.adaptiveFormats ?? [];
      const audioFormats = adaptive
        .filter((f) => Boolean(f.url) && f.mimeType?.startsWith('audio/'))
        .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));

      const preferred =
        audioFormats.find((f) => f.mimeType?.includes('audio/mp4')) ?? audioFormats[0];
      if (preferred?.url) {
        return preferred.url;
      }

      const fallback = (data.streamingData?.formats ?? []).find((f) => Boolean(f.url));
      if (fallback?.url) {
        return fallback.url;
      }
    } catch {
      // try next client
    }
  }

  // 2. Fallback to Piped public instances
  const pipedInstances = [
    'https://pipedapi.kavin.rocks',
    'https://api.piped.private.coffee',
  ];
  for (const base of pipedInstances) {
    try {
      const res = await fetch(`${base}/streams/${videoId}`);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        audioStreams?: Array<{ url?: string; mimeType?: string; bitrate?: number }>;
      };
      const streams = (data.audioStreams ?? [])
        .filter((s) => Boolean(s.url))
        .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
      const best = streams.find((s) => s.mimeType?.includes('mp4')) ?? streams[0];
      if (best?.url) return best.url;
    } catch {
      // try next instance
    }
  }

  return null;
}
