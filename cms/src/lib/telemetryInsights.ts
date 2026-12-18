import type { Payload, PayloadRequest } from 'payload';
import { extractGaClientId, extractGeoContext, sendGa4ServerEvent } from './ga4';
import { countryCodeToName, resolveCityCoords, type LonLat } from './geoCoords';
import { extractId } from './rbac';

export type InsightsRange = '1h' | '24h' | '7d' | '28d' | '30d' | '90d' | 'all';

export interface DailyTrendPoint {
  date: string;
  label: string;
  activeUsers: number;
  pageViews: number;
  songPlays: number;
  events: number;
  avgEngagementSeconds: number;
}

export interface CountryInsightItem {
  country: string;
  countryId: string;
  countryName: string;
  uniqueVisitors: number;
  activeUsers: number;
  sessions: number;
  events: number;
  percentage: number;
  sharePct: number;
}

export interface CityInsightItem {
  city: string;
  country: string;
  countryId: string;
  activeUsers: number;
  sessions: number;
  events: number;
  sharePct: number;
  coords: LonLat | null;
}

export interface ViewBreakdownItem {
  name: string;
  events: number;
  uniqueVisitors: number;
  sharePct: number;
}

export interface AudienceSegmentItem {
  segment: 'New' | 'Returning';
  users: number;
  sessions: number;
  sharePct: number;
}

export interface TrackedActionItem {
  eventName: string;
  label: string;
  isKeyEvent: boolean;
  count: number;
  uniqueUsers: number;
}

export interface TopPageItem {
  path: string;
  view: string;
  pageViews: number;
  activeUsers: number;
  events: number;
  avgDurationSeconds: number;
}

export type TelemetryInsightsResponse = Awaited<ReturnType<typeof computeRealtimeInsights>>;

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

const EVENT_LABELS: Record<string, { label: string; keyEvent: boolean }> = {
  song_play: { label: 'Song Plays', keyEvent: true },
  favorite_song_add: { label: 'Favorite Song Adds', keyEvent: true },
  playlist_created: { label: 'Playlists Created', keyEvent: true },
  sign_up: { label: 'Account Sign Ups', keyEvent: true },
  song_listen_duration: { label: 'Song Listen Sessions', keyEvent: false },
  button_click: { label: 'Button Clicks', keyEvent: false },
  page_view: { label: 'Page Views', keyEvent: false },
  visitor_session_start: { label: 'Session Starts', keyEvent: false },
  visit_duration: { label: 'Visit Duration Beacons', keyEvent: false },
  login: { label: 'User Logins', keyEvent: false },
  favorite_song_remove: { label: 'Favorite Removals', keyEvent: false },
  follow_user: { label: 'User Follows', keyEvent: false },
};

function humanizeEventName(eventName: string): { label: string; isKeyEvent: boolean } {
  const known = EVENT_LABELS[eventName];
  if (known) return { label: known.label, isKeyEvent: known.keyEvent };
  const label = eventName
    .split('_')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
  return { label: label || eventName, isKeyEvent: false };
}

function formatBucketLabel(date: Date, hourly: boolean): string {
  if (hourly) {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    });
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function bucketKey(date: Date, hourly: boolean): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (!hourly) return `${y}-${m}-${d}`;
  const h = String(date.getUTCHours()).padStart(2, '0');
  return `${y}-${m}-${d}T${h}:00Z`;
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
    case '28d':
      return new Date(now - 28 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now - 30 * 24 * 60 * 60 * 1000);
    case '90d':
      return new Date(now - 90 * 24 * 60 * 60 * 1000);
    case 'all':
    default:
      return null;
  }
}

export function parseInsightsRange(raw: string | null | undefined): InsightsRange {
  if (
    raw === '1h' ||
    raw === '24h' ||
    raw === '7d' ||
    raw === '28d' ||
    raw === '30d' ||
    raw === '90d' ||
    raw === 'all'
  ) {
    return raw;
  }
  return '28d';
}

export async function computeRealtimeInsights(
  payload: Payload,
  range: InsightsRange = '28d'
) {
  const now = Date.now();
  const rangeStart = getRangeStart(range);
  const cutoff5m = now - 5 * 60 * 1000;
  const cutoff30m = now - 30 * 60 * 1000;

  const eventWhere = rangeStart
    ? { createdAt: { greater_than_equal: rangeStart.toISOString() } }
    : undefined;

  const [
    eventsRes,
    totalUsersRes,
    rangeUsersRes,
    totalPlaylistsRes,
    publicPlaylistsRes,
    rangePlaylistsRes,
  ] = await Promise.all([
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
  const registeredVisitors = new Set<string>();
  const active5m = new Set<string>();
  const active30m = new Set<string>();
  const visitorSessionCount = new Map<string, number>();
  const visitorEventCount = new Map<string, number>();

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

  const countryMap = new Map<string, { visitors: Set<string>; sessions: number; events: number }>();
  const cityMap = new Map<
    string,
    { city: string; countryId: string; visitors: Set<string>; sessions: number; events: number }
  >();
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
  const viewMap = new Map<string, { visitors: Set<string>; events: number }>();
  const sourceMap = new Map<string, { visitors: Set<string>; events: number }>();
  const eventBreakdownMap = new Map<string, { visitors: Set<string>; count: number }>();
  const pageMap = new Map<
    string,
    { path: string; view: string; visitors: Set<string>; pageViews: number; events: number; durationSec: number }
  >();

  // Prepare time-series trend buckets
  const hourlyBuckets = range === '1h' || range === '24h';
  const trendMap = new Map<
    string,
    {
      date: string;
      label: string;
      visitors: Set<string>;
      pageViews: number;
      songPlays: number;
      events: number;
      engagementSeconds: number;
    }
  >();

  if (rangeStart) {
    const stepMs = hourlyBuckets ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const totalSteps = Math.min(90, Math.max(1, Math.ceil((now - rangeStart.getTime()) / stepMs)));
    for (let i = totalSteps - 1; i >= 0; i -= 1) {
      const d = new Date(now - i * stepMs);
      const key = bucketKey(d, hourlyBuckets);
      if (!trendMap.has(key)) {
        trendMap.set(key, {
          date: key,
          label: formatBucketLabel(d, hourlyBuckets),
          visitors: new Set<string>(),
          pageViews: 0,
          songPlays: 0,
          events: 0,
          engagementSeconds: 0,
        });
      }
    }
  }

  for (const doc of docs) {
    const eventName = String(doc.eventName || '');
    const clientId = String(doc.clientId || 'unknown');
    const createdMs = Date.parse(String(doc.createdAt || '')) || 0;
    const countryId = String(doc.country || 'UNKNOWN').toUpperCase();
    const cityRaw = String(doc.city || '').trim();
    const durationSec = asNumber(doc.durationSeconds);
    const activeView = String(doc.activeView || '').trim() || 'stage';
    const source = String(doc.source || 'web_beacon').trim();
    const pagePath = String(doc.pagePath || '/').trim() || '/';

    uniqueVisitors.add(clientId);
    if (doc.user) registeredVisitors.add(clientId);
    if (createdMs >= cutoff5m) active5m.add(clientId);
    if (createdMs >= cutoff30m) active30m.add(clientId);
    visitorEventCount.set(clientId, (visitorEventCount.get(clientId) || 0) + 1);

    // Trend bucket
    if (createdMs > 0) {
      const d = new Date(createdMs);
      const key = bucketKey(d, hourlyBuckets);
      let bucket = trendMap.get(key);
      if (!bucket) {
        bucket = {
          date: key,
          label: formatBucketLabel(d, hourlyBuckets),
          visitors: new Set<string>(),
          pageViews: 0,
          songPlays: 0,
          events: 0,
          engagementSeconds: 0,
        };
        trendMap.set(key, bucket);
      }
      bucket.visitors.add(clientId);
      bucket.events += 1;
      if (eventName === 'page_view') bucket.pageViews += 1;
      if (eventName === 'song_play') bucket.songPlays += 1;
      if (durationSec > 0) bucket.engagementSeconds += durationSec;
    }

    // Countries
    const countryEntry = countryMap.get(countryId) || {
      visitors: new Set<string>(),
      sessions: 0,
      events: 0,
    };
    countryEntry.visitors.add(clientId);
    countryEntry.events += 1;
    if (eventName === 'visitor_session_start') countryEntry.sessions += 1;
    countryMap.set(countryId, countryEntry);

    // Cities
    if (countryId !== 'UNKNOWN' && /^[A-Z]{2}$/.test(countryId)) {
      const cityLabel = cityRaw || countryCodeToName(countryId);
      const cityKey = `${cityLabel.toLowerCase()}|${countryId}`;
      const cityEntry = cityMap.get(cityKey) || {
        city: cityLabel,
        countryId,
        visitors: new Set<string>(),
        sessions: 0,
        events: 0,
      };
      cityEntry.visitors.add(clientId);
      cityEntry.events += 1;
      if (eventName === 'visitor_session_start') cityEntry.sessions += 1;
      cityMap.set(cityKey, cityEntry);
    }

    // Active views & sources
    const viewEntry = viewMap.get(activeView) || { visitors: new Set<string>(), events: 0 };
    viewEntry.visitors.add(clientId);
    viewEntry.events += 1;
    viewMap.set(activeView, viewEntry);

    const sourceLabel = source === 'backend' ? 'Backend API' : 'Web Beacon';
    const sourceEntry = sourceMap.get(sourceLabel) || { visitors: new Set<string>(), events: 0 };
    sourceEntry.visitors.add(clientId);
    sourceEntry.events += 1;
    sourceMap.set(sourceLabel, sourceEntry);

    // Event breakdown
    if (eventName) {
      const eb = eventBreakdownMap.get(eventName) || { visitors: new Set<string>(), count: 0 };
      eb.visitors.add(clientId);
      eb.count += 1;
      eventBreakdownMap.set(eventName, eb);
    }

    // Top pages
    const pageEntry = pageMap.get(pagePath) || {
      path: pagePath,
      view: activeView,
      visitors: new Set<string>(),
      pageViews: 0,
      events: 0,
      durationSec: 0,
    };
    pageEntry.visitors.add(clientId);
    pageEntry.events += 1;
    if (eventName === 'page_view') pageEntry.pageViews += 1;
    if (durationSec > 0) pageEntry.durationSec += durationSec;
    pageMap.set(pagePath, pageEntry);

    if (eventName === 'visitor_session_start') {
      totalSessions += 1;
      visitorSessionCount.set(clientId, (visitorSessionCount.get(clientId) || 0) + 1);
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
  const totalEvents = docs.length;
  const effectiveSessions = Math.max(totalSessions, totalUniqueVisitors);
  const avgVisitPerVisitor =
    visitVisitors.size > 0 ? Math.round(totalVisitSeconds / visitVisitors.size) : 0;
  const avgVisitPerSession =
    effectiveSessions > 0 ? Math.round(totalVisitSeconds / effectiveSessions) : avgVisitPerVisitor;
  const avgListenPerPlay =
    totalSongPlays > 0 ? Math.round(totalListenSeconds / totalSongPlays) : 0;

  // Engaged visitors: visitors who played a song, clicked a button, or stayed > 10s
  let returningUsers = 0;
  let returningSessions = 0;
  let newUsers = 0;
  let newSessions = 0;
  for (const cid of uniqueVisitors) {
    const sess = visitorSessionCount.get(cid) || 1;
    const evs = visitorEventCount.get(cid) || 1;
    if (sess > 1 || evs >= 5) {
      returningUsers += 1;
      returningSessions += sess;
    } else {
      newUsers += 1;
      newSessions += sess;
    }
  }

  const audienceSegments: AudienceSegmentItem[] = [
    {
      segment: 'New',
      users: newUsers,
      sessions: newSessions,
      sharePct:
        totalUniqueVisitors > 0 ? Math.round((newUsers / totalUniqueVisitors) * 1000) / 10 : 0,
    },
    {
      segment: 'Returning',
      users: returningUsers,
      sessions: returningSessions,
      sharePct:
        totalUniqueVisitors > 0 ? Math.round((returningUsers / totalUniqueVisitors) * 1000) / 10 : 0,
    },
  ];

  const countries: CountryInsightItem[] = Array.from(countryMap.entries())
    .map(([countryId, data]) => {
      const pct =
        totalUniqueVisitors > 0
          ? Math.round((data.visitors.size / totalUniqueVisitors) * 1000) / 10
          : 0;
      return {
        country: countryId,
        countryId,
        countryName: countryCodeToName(countryId),
        uniqueVisitors: data.visitors.size,
        activeUsers: data.visitors.size,
        sessions: Math.max(data.sessions, data.visitors.size),
        events: data.events,
        percentage: pct,
        sharePct: pct,
      };
    })
    .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors || b.events - a.events);

  const cities: CityInsightItem[] = Array.from(cityMap.values())
    .map((data) => {
      const pct =
        totalUniqueVisitors > 0
          ? Math.round((data.visitors.size / totalUniqueVisitors) * 1000) / 10
          : 0;
      return {
        city: data.city,
        country: countryCodeToName(data.countryId),
        countryId: data.countryId,
        activeUsers: data.visitors.size,
        sessions: Math.max(data.sessions, data.visitors.size),
        events: data.events,
        sharePct: pct,
        coords: resolveCityCoords(data.city, data.countryId),
      };
    })
    .sort((a, b) => b.activeUsers - a.activeUsers || b.events - a.events)
    .slice(0, 60);

  const dailyTrend: DailyTrendPoint[] = Array.from(trendMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((b) => ({
      date: b.date,
      label: b.label,
      activeUsers: b.visitors.size,
      pageViews: b.pageViews,
      songPlays: b.songPlays,
      events: b.events,
      avgEngagementSeconds:
        b.visitors.size > 0 ? Math.round(b.engagementSeconds / b.visitors.size) : 0,
    }));

  const activeViews: ViewBreakdownItem[] = Array.from(viewMap.entries())
    .map(([name, data]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      events: data.events,
      uniqueVisitors: data.visitors.size,
      sharePct: totalEvents > 0 ? Math.round((data.events / totalEvents) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.events - a.events);

  const telemetrySources: ViewBreakdownItem[] = Array.from(sourceMap.entries())
    .map(([name, data]) => ({
      name,
      events: data.events,
      uniqueVisitors: data.visitors.size,
      sharePct: totalEvents > 0 ? Math.round((data.events / totalEvents) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.events - a.events);

  const trackedActions: TrackedActionItem[] = Array.from(eventBreakdownMap.entries())
    .map(([eventName, data]) => {
      const meta = humanizeEventName(eventName);
      return {
        eventName,
        label: meta.label,
        isKeyEvent: meta.isKeyEvent,
        count: data.count,
        uniqueUsers: data.visitors.size,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  const topPages: TopPageItem[] = Array.from(pageMap.values())
    .map((p) => ({
      path: p.path,
      view: p.view,
      pageViews: p.pageViews || p.events,
      activeUsers: p.visitors.size,
      events: p.events,
      avgDurationSeconds: p.visitors.size > 0 ? Math.round(p.durationSec / p.visitors.size) : 0,
    }))
    .sort((a, b) => b.pageViews - a.pageViews || b.events - a.events)
    .slice(0, 15);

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
  const totalKeyEvents =
    totalSongPlays + totalFavoriteAdds + playlistCreatedEventsInRange + signUpEventsInRange;

  return {
    range,
    generatedAt: new Date(now).toISOString(),
    totalEvents,
    totalKeyEvents,
    ga4: {
      gtmContainerId: process.env.GTM_CONTAINER_ID || 'GTM-W3VGG9N6',
      propertyId: process.env.GA4_PROPERTY_ID || '570901958',
      measurementId: process.env.GA4_MEASUREMENT_ID || '',
      measurementProtocolConfigured: Boolean(
        process.env.GA4_MEASUREMENT_ID && process.env.GA4_API_SECRET
      ),
      realtimeWindowMinutes: 30,
    },
    visitors: {
      activeRealtime5m: active5m.size,
      activeRealtime30m: active30m.size,
      uniqueVisitors: totalUniqueVisitors,
      registeredVisitors: registeredVisitors.size,
      totalSessions: effectiveSessions,
      totalPageViews,
      viewsPerVisitor:
        totalUniqueVisitors > 0
          ? Math.round((totalPageViews / totalUniqueVisitors) * 100) / 100
          : 0,
    },
    dailyTrend,
    activeViews,
    telemetrySources,
    audienceSegments,
    trackedActions,
    topPages,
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
    cities,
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
      city: String(d.city || ''),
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
