import type { Payload, PayloadRequest } from 'payload';
import { extractGaClientId, extractGeoContext, sendGa4ServerEvent } from './ga4';
import { extractId } from './rbac';

export type InsightsRange = '1h' | '24h' | '7d' | '30d' | 'all';

type TelemetryListener = () => void;
const realtimeListeners = new Set<TelemetryListener>();

export function subscribeTelemetryUpdates(listener: TelemetryListener): () => void {
  realtimeListeners.add(listener);
  return () => {
    realtimeListeners.delete(listener);
  };
}

function notifyTelemetryListeners(): void {
  for (const listener of realtimeListeners) {
    try {
      listener();
    } catch {
      // Ignore closed stream callbacks.
    }
  }
}

function asString(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function asNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

export async function recordTelemetryEvent(
  req: PayloadRequest,
  input: {
    name: string;
    params?: Record<string, unknown>;
    userId?: string | number | null;
    clientId?: string;
    source?: 'backend' | 'web_beacon';
    forwardToGa4?: boolean;
  }
): Promise<{ stored: boolean; forwardedToGa4: boolean }> {
  const params = input.params || {};
  const clientId = extractGaClientId(req, input.clientId);
  const geo = extractGeoContext(req);
  const country =
    geo.country ||
    asString(params.access_country, 16) ||
    asString(params.app_country, 16) ||
    'UNKNOWN';

  const resolvedUserId = extractId(input.userId ?? req.user?.id ?? null);
  const durationSeconds =
    asNumber(params.listen_seconds) || asNumber(params.duration_seconds) || 0;

  let stored = false;
  try {
    await req.payload.create({
      collection: 'telemetry-events' as never,
      overrideAccess: true,
      data: {
        eventName: input.name,
        clientId,
        user: resolvedUserId ?? undefined,
        country: country.toUpperCase(),
        region: geo.region || undefined,
        city: geo.city || undefined,
        pagePath: asString(params.page_path, 200) || undefined,
        activeView: asString(params.active_view, 40) || undefined,
        buttonName: asString(params.button_name, 80) || undefined,
        buttonLabel: asString(params.button_label, 120) || undefined,
        buttonSection: asString(params.button_section, 60) || undefined,
        trackId: asString(params.track_id, 80) || undefined,
        videoId: asString(params.video_id, 40) || undefined,
        trackTitle: asString(params.track_title, 160) || undefined,
        trackArtist: asString(params.track_artist, 160) || undefined,
        playlistId: asString(params.playlist_id, 64) || undefined,
        playlistName: asString(params.playlist_name, 120) || undefined,
        durationSeconds,
        source: input.source || 'web_beacon',
        metadata: params,
      } as never,
    });
    stored = true;
    notifyTelemetryListeners();
  } catch {
    stored = false;
  }

  let forwardedToGa4 = false;
  if (input.forwardToGa4 !== false) {
    forwardedToGa4 = await sendGa4ServerEvent(req, {
      name: input.name,
      params,
      userId: resolvedUserId,
      clientId,
      source: input.source,
    });
  }

  return { stored, forwardedToGa4 };
}

function getRangeStart(range: InsightsRange): Date | null {
  const now = Date.now();
  switch (range) {
    case '1h':
      return new Date(now - 60 * 60 * 1000);
    case '24h':
      return new Date(now - 24 * 60 * 60 * 1000);
    case '7d':
      return new Date(now - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now - 30 * 24 * 60 * 60 * 1000);
    case 'all':
    default:
      return null;
  }
}

export function parseInsightsRange(raw: string | null | undefined): InsightsRange {
  if (raw === '1h' || raw === '24h' || raw === '7d' || raw === '30d' || raw === 'all') {
    return raw;
  }
  return '24h';
}

export async function computeRealtimeInsights(
  payload: Payload,
  range: InsightsRange = '24h'
) {
  const now = Date.now();
  const rangeStart = getRangeStart(range);
  const cutoff5m = now - 5 * 60 * 1000;
  const cutoff30m = now - 30 * 60 * 1000;

  const eventWhere = rangeStart
    ? { createdAt: { greater_than_equal: rangeStart.toISOString() } }
    : undefined;

  const [eventsRes, totalUsersRes, rangeUsersRes, totalPlaylistsRes, publicPlaylistsRes, rangePlaylistsRes] =
    await Promise.all([
      payload.find({
        collection: 'telemetry-events' as never,
        where: eventWhere as never,
        sort: '-createdAt',
        limit: 5000,
        depth: 0,
        overrideAccess: true,
      }),
      payload.count({
        collection: 'users',
        overrideAccess: true,
      }),
      rangeStart
        ? payload.count({
            collection: 'users',
            where: { createdAt: { greater_than_equal: rangeStart.toISOString() } },
            overrideAccess: true,
          })
        : Promise.resolve(null),
      payload.count({
        collection: 'playlists',
        overrideAccess: true,
      }),
      payload.count({
        collection: 'playlists',
        where: { visibility: { equals: 'public' } },
        overrideAccess: true,
      }),
      rangeStart
        ? payload.count({
            collection: 'playlists',
            where: { createdAt: { greater_than_equal: rangeStart.toISOString() } },
            overrideAccess: true,
          })
        : Promise.resolve(null),
    ]);

  const docs = (eventsRes.docs || []) as unknown as Array<Record<string, unknown>>;

  const uniqueVisitors = new Set<string>();
  const active5m = new Set<string>();
  const active30m = new Set<string>();
  let totalSessions = 0;
  let totalPageViews = 0;

  let totalVisitSeconds = 0;
  const visitVisitors = new Set<string>();

  let totalListenSeconds = 0;
  let totalSongPlays = 0;

  let totalFavoriteAdds = 0;
  let totalFavoriteRemoves = 0;
  let signUpEventsInRange = 0;
  let playlistCreatedEventsInRange = 0;
  let totalButtonClicks = 0;

  const countryMap = new Map<string, { visitors: Set<string>; events: number }>();
  const buttonMap = new Map<
    string,
    { buttonName: string; buttonLabel: string; buttonSection: string; count: number }
  >();
  const favoriteMap = new Map<
    string,
    {
      trackId: string;
      videoId: string;
      title: string;
      artist: string;
      adds: number;
      removes: number;
    }
  >();
  const playMap = new Map<
    string,
    { trackId: string; videoId: string; title: string; artist: string; plays: number }
  >();
  const listenMap = new Map<
    string,
    { trackId: string; videoId: string; title: string; artist: string; listenSeconds: number }
  >();

  for (const doc of docs) {
    const eventName = String(doc.eventName || '');
    const clientId = String(doc.clientId || 'unknown');
    const createdMs = Date.parse(String(doc.createdAt || '')) || 0;
    const country = String(doc.country || 'UNKNOWN').toUpperCase();
    const durationSec = asNumber(doc.durationSeconds);

    uniqueVisitors.add(clientId);
    if (createdMs >= cutoff5m) active5m.add(clientId);
    if (createdMs >= cutoff30m) active30m.add(clientId);

    const countryEntry = countryMap.get(country) || { visitors: new Set<string>(), events: 0 };
    countryEntry.visitors.add(clientId);
    countryEntry.events += 1;
    countryMap.set(country, countryEntry);

    if (eventName === 'visitor_session_start') {
      totalSessions += 1;
    } else if (eventName === 'page_view') {
      totalPageViews += 1;
    } else if (eventName === 'visit_duration') {
      if (durationSec > 0) {
        totalVisitSeconds += durationSec;
        visitVisitors.add(clientId);
      }
    } else if (eventName === 'song_listen_duration') {
      if (durationSec > 0) {
        totalListenSeconds += durationSec;
        const trackId = String(doc.trackId || doc.videoId || 'unknown');
        const entry = listenMap.get(trackId) || {
          trackId,
          videoId: String(doc.videoId || ''),
          title: String(doc.trackTitle || 'Unknown Track'),
          artist: String(doc.trackArtist || 'Unknown Artist'),
          listenSeconds: 0,
        };
        entry.listenSeconds += durationSec;
        listenMap.set(trackId, entry);
      }
    } else if (eventName === 'song_play') {
      totalSongPlays += 1;
      const trackId = String(doc.trackId || doc.videoId || 'unknown');
      const entry = playMap.get(trackId) || {
        trackId,
        videoId: String(doc.videoId || ''),
        title: String(doc.trackTitle || 'Unknown Track'),
        artist: String(doc.trackArtist || 'Unknown Artist'),
        plays: 0,
      };
      entry.plays += 1;
      playMap.set(trackId, entry);
    } else if (eventName === 'favorite_song_add' || eventName === 'favorite_song_remove') {
      const trackId = String(doc.trackId || doc.videoId || 'unknown');
      const entry = favoriteMap.get(trackId) || {
        trackId,
        videoId: String(doc.videoId || ''),
        title: String(doc.trackTitle || 'Unknown Track'),
        artist: String(doc.trackArtist || 'Unknown Artist'),
        adds: 0,
        removes: 0,
      };
      if (eventName === 'favorite_song_add') {
        totalFavoriteAdds += 1;
        entry.adds += 1;
      } else {
        totalFavoriteRemoves += 1;
        entry.removes += 1;
      }
      favoriteMap.set(trackId, entry);
    } else if (eventName === 'button_click') {
      totalButtonClicks += 1;
      const buttonName = String(doc.buttonName || 'unnamed_button');
      const entry = buttonMap.get(buttonName) || {
        buttonName,
        buttonLabel: String(doc.buttonLabel || buttonName),
        buttonSection: String(doc.buttonSection || 'page'),
        count: 0,
      };
      entry.count += 1;
      buttonMap.set(buttonName, entry);
    } else if (eventName === 'sign_up') {
      signUpEventsInRange += 1;
    } else if (eventName === 'playlist_created') {
      playlistCreatedEventsInRange += 1;
    }
  }

  const totalUniqueVisitors = uniqueVisitors.size;
  const avgVisitPerVisitor =
    visitVisitors.size > 0 ? Math.round(totalVisitSeconds / visitVisitors.size) : 0;
  const avgVisitPerSession =
    totalSessions > 0 ? Math.round(totalVisitSeconds / totalSessions) : avgVisitPerVisitor;
  const avgListenPerPlay =
    totalSongPlays > 0 ? Math.round(totalListenSeconds / totalSongPlays) : 0;

  const countries = Array.from(countryMap.entries())
    .map(([country, data]) => ({
      country,
      uniqueVisitors: data.visitors.size,
      events: data.events,
      percentage:
        totalUniqueVisitors > 0
          ? Math.round((data.visitors.size / totalUniqueVisitors) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors || b.events - a.events);

  const topFavorites = Array.from(favoriteMap.values())
    .map((item) => ({
      ...item,
      netFavorites: Math.max(0, item.adds - item.removes),
    }))
    .sort((a, b) => b.netFavorites - a.netFavorites || b.adds - a.adds)
    .slice(0, 15);

  const topPlayed = Array.from(playMap.values())
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 15);

  const topListenedSongs = Array.from(listenMap.values())
    .map((item) => ({
      ...item,
      listenSeconds: Math.round(item.listenSeconds),
      formattedDuration: formatDuration(item.listenSeconds),
    }))
    .sort((a, b) => b.listenSeconds - a.listenSeconds)
    .slice(0, 15);

  const buttonClicksByName = Array.from(buttonMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 50);

  const totalPlaylists = totalPlaylistsRes.totalDocs;
  const publicPlaylists = publicPlaylistsRes.totalDocs;

  return {
    range,
    generatedAt: new Date(now).toISOString(),
    ga4: {
      gtmContainerId: process.env.GTM_CONTAINER_ID || 'GTM-W3VGG9N6',
      propertyId: process.env.GA4_PROPERTY_ID || '570901958',
      measurementId: process.env.GA4_MEASUREMENT_ID || 'G-CPR2X317Y7',
      measurementProtocolConfigured: Boolean(
        process.env.GA4_MEASUREMENT_ID && process.env.GA4_API_SECRET
      ),
      realtimeWindowMinutes: 30,
    },
    visitors: {
      activeRealtime5m: active5m.size,
      activeRealtime30m: active30m.size,
      uniqueVisitors: totalUniqueVisitors,
      totalSessions,
      totalPageViews,
    },
    favoriteSongs: {
      totalFavoriteAdds,
      totalFavoriteRemoves,
      netFavorites: Math.max(0, totalFavoriteAdds - totalFavoriteRemoves),
      topFavorites,
      topPlayed,
    },
    visitDuration: {
      totalSeconds: Math.round(totalVisitSeconds),
      formattedTotal: formatDuration(totalVisitSeconds),
      averageSecondsPerVisitor: avgVisitPerVisitor,
      formattedAveragePerVisitor: formatDuration(avgVisitPerVisitor),
      averageSecondsPerSession: avgVisitPerSession,
      formattedAveragePerSession: formatDuration(avgVisitPerSession),
    },
    songListeningDuration: {
      totalSeconds: Math.round(totalListenSeconds),
      formattedTotal: formatDuration(totalListenSeconds),
      totalSongPlays,
      averageSecondsPerPlay: avgListenPerPlay,
      formattedAveragePerPlay: formatDuration(avgListenPerPlay),
      topListenedSongs,
    },
    registrations: {
      totalRegisteredUsers: totalUsersRes.totalDocs,
      newUsersInRange: rangeUsersRes ? rangeUsersRes.totalDocs : totalUsersRes.totalDocs,
      signUpEventsInRange,
    },
    countries,
    buttonClicks: {
      totalClicks: totalButtonClicks,
      uniqueButtons: buttonMap.size,
      byButton: buttonClicksByName,
    },
    playlists: {
      totalPlaylists,
      publicPlaylists,
      privatePlaylists: Math.max(0, totalPlaylists - publicPlaylists),
      createdInRange: rangePlaylistsRes ? rangePlaylistsRes.totalDocs : totalPlaylists,
      playlistCreatedEventsInRange,
    },
    recentEvents: docs.slice(0, 20).map((d) => ({
      id: String(d.id),
      eventName: String(d.eventName || ''),
      country: String(d.country || 'UNKNOWN'),
      pagePath: String(d.pagePath || ''),
      buttonName: String(d.buttonName || ''),
      trackTitle: String(d.trackTitle || ''),
      trackArtist: String(d.trackArtist || ''),
      playlistName: String(d.playlistName || ''),
      durationSeconds: asNumber(d.durationSeconds),
      source: String(d.source || 'web_beacon'),
      createdAt: String(d.createdAt || ''),
    })),
  };
}
