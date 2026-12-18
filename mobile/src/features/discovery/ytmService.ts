import AsyncStorage from '@react-native-async-storage/async-storage';
import { Innertube } from 'youtubei.js/react-native';
import type { CountryCode, CuratedMix, Language, Track, WeatherScene } from '@/shared/types/domain';
import { LOCAL_FEATURED_TRACK, STARTER_TRACKS } from '@/features/lyrics/localLyrics';

const CACHE_PREFIX = 'zmusic_ytm_v2_';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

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

// Singleton Innertube clients keyed by "gl:hl"
const clientPromises = new Map<string, Promise<Innertube>>();

function getInnertube(country: CountryCode = 'ID', lang: Language = 'id'): Promise<Innertube> {
  const gl = country === 'GLOBAL' ? 'US' : country;
  const hl = lang === 'en' ? 'en' : 'id';
  const key = `${gl}:${hl}`;

  const existing = clientPromises.get(key);
  if (existing) return existing;

  const created = Innertube.create({
    lang: hl,
    location: gl,
    retrieve_player: false,
  }).catch((err) => {
    clientPromises.delete(key);
    throw err;
  });

  clientPromises.set(key, created);
  return created;
}

// Lightweight memory + AsyncStorage TTL cache to reduce repeated InnerTube traffic
const memCache = new Map<string, { expiresAt: number; data: unknown }>();

async function readCache<T>(key: string): Promise<T | null> {
  const now = Date.now();
  const inMem = memCache.get(key);
  if (inMem && inMem.expiresAt > now) {
    return inMem.data as T;
  }

  try {
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt?: number; data?: T };
    if (parsed.expiresAt && parsed.expiresAt > now && parsed.data !== undefined) {
      memCache.set(key, { expiresAt: parsed.expiresAt, data: parsed.data });
      return parsed.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

async function writeCache<T>(key: string, data: T): Promise<void> {
  const entry = { expiresAt: Date.now() + CACHE_TTL_MS, data };
  memCache.set(key, entry);
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // ignore storage errors
  }
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function upgradeThumbnail(url: string | undefined, videoId: string): string {
  if (!url) return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  return url.replace(/w\d+-h\d+/, 'w544-h544');
}

interface SearchSongNode {
  id?: string;
  title?: string;
  artists?: Array<{ name?: string }>;
  author?: { name?: string };
  album?: { name?: string };
  duration?: { seconds?: number; text?: string };
  thumbnail?: { contents?: Array<{ url?: string }> };
}

interface SearchShelfNode {
  contents?: SearchSongNode[];
}

export async function searchYtmTracks(
  query: string,
  country: CountryCode = 'ID',
  lang: Language = 'id',
  limit = 16
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const yt = await getInnertube(country, lang);
    const search = await yt.music.search(trimmed, { type: 'song' });
    const shelves = (search.contents ?? []) as unknown as SearchShelfNode[];

    const seen = new Set<string>();
    const results: Track[] = [];

    for (const shelf of shelves) {
      const items = shelf.contents ?? [];
      for (const item of items) {
        const videoId = item.id;
        const title = item.title?.trim();
        if (!videoId || !title || seen.has(videoId)) continue;
        seen.add(videoId);

        const artistNames = (item.artists ?? [])
          .map((a) => a.name?.trim())
          .filter((n): n is string => Boolean(n));
        const artist =
          artistNames.length > 0
            ? artistNames.join(', ')
            : item.author?.name?.trim() || 'Unknown Artist';
        const album = item.album?.name?.trim() ?? '';

        const durationSec = item.duration?.seconds && item.duration.seconds > 0
          ? item.duration.seconds
          : 210;
        const durationText = item.duration?.text || formatDuration(durationSec);

        const thumbs = item.thumbnail?.contents ?? [];
        const rawThumb = thumbs[thumbs.length - 1]?.url;

        results.push({
          id: `yt-${videoId}`,
          source: 'youtube',
          videoId,
          title,
          artist,
          album,
          durationSec,
          durationText,
          thumbnail: upgradeThumbnail(rawThumb, videoId),
        });

        if (results.length >= limit) return results;
      }
    }

    return results;
  } catch {
    return [];
  }
}

interface UpNextNode {
  video_id?: string;
  title?: { toString: () => string } | string;
  author?: string;
  artists?: Array<{ name?: string }>;
  album?: { name?: string };
  duration?: { seconds?: number; text?: string };
  thumbnail?: Array<{ url?: string }>;
}

export async function fetchUpNextTracks(
  videoId: string,
  country: CountryCode = 'ID',
  lang: Language = 'id',
  limit = 15
): Promise<Track[]> {
  if (!videoId) return [];

  try {
    const yt = await getInnertube(country, lang);
    const upNext = await yt.music.getUpNext(videoId);
    const nodes = (upNext?.contents ?? []) as unknown as UpNextNode[];

    const seen = new Set<string>([videoId]);
    const results: Track[] = [];

    for (const node of nodes) {
      const id = node.video_id;
      const title =
        typeof node.title === 'string'
          ? node.title.trim()
          : node.title?.toString().trim() ?? '';
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);

      const artistNames = (node.artists ?? [])
        .map((a) => a.name?.trim())
        .filter((n): n is string => Boolean(n));
      const artist =
        artistNames.length > 0
          ? artistNames.join(', ')
          : node.author?.trim() || 'Unknown Artist';
      const album = node.album?.name?.trim() ?? '';

      const durationSec =
        node.duration?.seconds && node.duration.seconds > 0
          ? node.duration.seconds
          : 210;
      const durationText = formatDuration(durationSec);
      const rawThumb = node.thumbnail?.[node.thumbnail.length - 1]?.url;

      results.push({
        id: `yt-${id}`,
        source: 'youtube',
        videoId: id,
        title,
        artist,
        album,
        durationSec,
        durationText,
        thumbnail: upgradeThumbnail(rawThumb, id),
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch {
    return [];
  }
}

export async function fetchYtmLyrics(
  videoId: string,
  country: CountryCode = 'ID',
  lang: Language = 'id'
): Promise<string | null> {
  if (!videoId) return null;
  try {
    const yt = await getInnertube(country, lang);
    const lyrics = await yt.music.getLyrics(videoId);
    const text = lyrics?.description?.toString().trim();
    return text && text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

export async function fetchCountryCharts(
  country: CountryCode,
  lang: Language
): Promise<Track[]> {
  const cacheKey = `charts_${country}_${lang}`;
  const cached = await readCache<Track[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  const query = COUNTRY_CHART_QUERIES[country] ?? COUNTRY_CHART_QUERIES.ID;
  const tracks = await searchYtmTracks(query, country, lang, 18);
  if (tracks.length === 0) {
    return STARTER_TRACKS;
  }
  const hasLocal = tracks.some((t) => t.videoId === LOCAL_FEATURED_TRACK.videoId);
  const final =
    country === 'ID' && !hasLocal ? [LOCAL_FEATURED_TRACK, ...tracks] : tracks;
  await writeCache(cacheKey, final);
  return final;
}

export async function fetchDailyDiscover(
  country: CountryCode,
  lang: Language,
  seed = 0
): Promise<Track[]> {
  const pool = DAILY_DISCOVER_POOLS[country] ?? DAILY_DISCOVER_POOLS.ID;
  const query = pool[seed % pool.length];
  const cacheKey = `discover_${country}_${lang}_${seed % pool.length}`;
  const cached = await readCache<Track[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  const tracks = await searchYtmTracks(query, country, lang, 14);
  if (tracks.length > 0) {
    await writeCache(cacheKey, tracks);
    return tracks;
  }
  return STARTER_TRACKS;
}

export async function fetchCuratedMixes(lang: Language): Promise<CuratedMix[]> {
  const cacheKey = `mixes_${lang}`;
  const cached = await readCache<CuratedMix[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  const settled = await Promise.all(
    MIX_DEFS.map(async (def) => {
      const q = lang === 'id' ? def.queryId : def.queryEn;
      const tracks = await searchYtmTracks(
        q,
        lang === 'id' ? 'ID' : 'GLOBAL',
        lang,
        10
      );
      return {
        id: def.id,
        key: def.key,
        mood: def.mood,
        tracks: tracks.length > 0 ? tracks : STARTER_TRACKS,
      };
    })
  );

  const hasLiveData = settled.some(
    (m) => m.tracks.length > 0 && m.tracks[0]?.id !== STARTER_TRACKS[0]?.id
  );
  if (hasLiveData) {
    await writeCache(cacheKey, settled);
  }
  return settled;
}
