export interface Ga4TrackInfo {
  trackId: string;
  videoId?: string;
  title: string;
  artist: string;
  album?: string;
  source?: string;
  durationSec?: number;
}

type GaParams = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const STORAGE_CID_KEY = 'zmusic_ga_cid_v1';
const SESSION_START_KEY = 'zmusic_ga_session_started_v1';

export const GTM_CONTAINER_ID = (
  import.meta.env.VITE_GTM_ID ?? 'GTM-W3VGG9N6'
).trim();

export const GA4_MEASUREMENT_ID = (
  import.meta.env.VITE_GA4_MEASUREMENT_ID || 'G-CPR2X317Y7'
).trim();

let initialized = false;
let currentUserId: string | null = null;

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function cleanParams(params: GaParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      out[key] = value;
    }
  }
  return out;
}

function slugifyLabel(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'unnamed_button';
}

function getTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export function getGaClientId(): string {
  if (!isBrowser()) return 'server.0';

  const match = document.cookie.match(/(?:^|;\s*)_ga=GA\d+\.\d+\.(\d+\.\d+)/);
  if (match?.[1]) {
    return match[1];
  }

  try {
    const existing = localStorage.getItem(STORAGE_CID_KEY);
    if (existing) return existing;
    const generated = `${Math.floor(Math.random() * 2147483647)}.${Math.floor(Date.now() / 1000)}`;
    localStorage.setItem(STORAGE_CID_KEY, generated);
    return generated;
  } catch {
    return `${Math.floor(Math.random() * 2147483647)}.${Math.floor(Date.now() / 1000)}`;
  }
}

export function initAnalytics(): void {
  if (!isBrowser() || initialized) return;
  if (!GTM_CONTAINER_ID && !GA4_MEASUREMENT_ID) return;
  initialized = true;

  window.dataLayer = window.dataLayer || [];

  // Prefer GTM when configured so GA4 is managed by the container without double-counting.
  if (GTM_CONTAINER_ID) {
    window.dataLayer.push({
      'gtm.start': Date.now(),
      event: 'gtm.js',
    });

    if (!document.querySelector('script[src*="googletagmanager.com/gtm.js"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_CONTAINER_ID)}`;
      document.head.appendChild(script);
    }
    return;
  }

  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };

  window.gtag('js', new Date());
  // Disable automatic initial page_view so SPA route tracking owns every page_view.
  window.gtag('config', GA4_MEASUREMENT_ID, {
    send_page_view: false,
    transport_type: 'beacon',
  });

  if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`;
    document.head.appendChild(script);
  }
}

export function setAnalyticsUser(userId: string | number | null | undefined): void {
  if (!isBrowser()) return;
  if (!GTM_CONTAINER_ID && !GA4_MEASUREMENT_ID) return;
  initAnalytics();
  currentUserId = userId ? String(userId) : null;

  if (GTM_CONTAINER_ID) {
    window.dataLayer?.push({
      user_id: currentUserId || undefined,
    });
    return;
  }

  window.gtag?.('config', GA4_MEASUREMENT_ID, {
    user_id: currentUserId || undefined,
    send_page_view: false,
  });
}

export function trackEvent(
  eventName: string,
  params: GaParams = {},
  options?: { beacon?: boolean }
): void {
  if (!isBrowser()) return;
  if (!GTM_CONTAINER_ID && !GA4_MEASUREMENT_ID) return;
  initAnalytics();
  const payload = cleanParams({
    ...params,
    user_id: currentUserId || undefined,
    transport_type: options?.beacon ? 'beacon' : undefined,
  });

  if (GTM_CONTAINER_ID) {
    window.dataLayer?.push({
      event: eventName,
      ...payload,
    });
    return;
  }

  window.gtag?.('event', eventName, payload);
}

export function sendBackendTelemetryBeacon(
  eventName: string,
  params: GaParams = {},
  options?: { forwardToGa4?: boolean }
): void {
  if (!isBrowser()) return;
  const payload = JSON.stringify({
    name: eventName,
    clientId: getGaClientId(),
    userId: currentUserId || undefined,
    forwardToGa4: options?.forwardToGa4 ?? false,
    params: cleanParams(params),
  });

  if (typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([payload], { type: 'application/json' });
    navigator.sendBeacon('/api/zmusic/telemetry', blob);
    return;
  }

  void fetch('/api/zmusic/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
    credentials: 'include',
  }).catch(() => {});
}

export function trackPageView(params: {
  pagePath: string;
  pageTitle?: string;
  activeView?: string;
  appCountry?: string;
  language?: string;
}): void {
  if (!isBrowser()) return;
  const eventParams: GaParams = {
    page_path: params.pagePath,
    page_location: window.location.href,
    page_title: params.pageTitle || document.title,
    active_view: params.activeView,
    app_country: params.appCountry,
    language: params.language,
    browser_locale: navigator.language,
    timezone: getTimezone(),
  };
  trackEvent('page_view', eventParams);
  sendBackendTelemetryBeacon('page_view', eventParams, { forwardToGa4: false });
}

export function trackVisitorSessionOnce(params: {
  appCountry: string;
  language: string;
  isAuthenticated: boolean;
}): void {
  if (!isBrowser()) return;
  try {
    if (sessionStorage.getItem(SESSION_START_KEY) === '1') return;
    sessionStorage.setItem(SESSION_START_KEY, '1');
  } catch {
    // Continue even if sessionStorage is restricted.
  }

  const eventParams: GaParams = {
    page_path: window.location.pathname || '/',
    referrer: document.referrer || 'direct',
    app_country: params.appCountry,
    language: params.language,
    browser_locale: navigator.language,
    timezone: getTimezone(),
    is_authenticated: params.isAuthenticated,
    value: 1,
  };

  trackEvent('visitor_session_start', eventParams);
  sendBackendTelemetryBeacon('visitor_session_start', eventParams, { forwardToGa4: false });
}

export function trackSignUp(userId: string | number, method = 'email_password'): void {
  setAnalyticsUser(userId);
  trackEvent('sign_up', {
    method,
    value: 1,
  });
}

export function trackLogin(userId: string | number, method = 'identifier_password'): void {
  setAnalyticsUser(userId);
  trackEvent('login', {
    method,
  });
}

export function trackPlaylistCreated(params: {
  playlistId: string;
  playlistName: string;
  visibility: string;
  initialTrackCount: number;
}): void {
  trackEvent('playlist_created', {
    playlist_id: params.playlistId,
    playlist_name: params.playlistName.slice(0, 100),
    visibility: params.visibility,
    initial_track_count: params.initialTrackCount,
    value: 1,
  });
}

export function trackFavoriteSong(
  action: 'add' | 'remove',
  params: {
    track: Ga4TrackInfo;
    playlistId: string;
    playlistName: string;
  }
): void {
  const isFavorites = params.playlistName.toLowerCase().includes('favorite');
  const eventName = action === 'add' ? 'favorite_song_add' : 'favorite_song_remove';
  const eventParams: GaParams = {
    track_id: params.track.trackId,
    video_id: params.track.videoId,
    track_title: params.track.title.slice(0, 100),
    track_artist: params.track.artist.slice(0, 100),
    track_album: params.track.album?.slice(0, 100),
    playlist_id: params.playlistId,
    playlist_name: params.playlistName.slice(0, 100),
    is_favorites_playlist: isFavorites,
    value: 1,
  };
  trackEvent(eventName, eventParams);
  // Backend PATCH/POST playlists already records favorite_song_add; mirror removals here.
  if (action === 'remove') {
    sendBackendTelemetryBeacon(eventName, eventParams, { forwardToGa4: false });
  }
}

export function trackSongPlay(params: {
  track: Ga4TrackInfo;
  appCountry: string;
}): void {
  const eventParams: GaParams = {
    track_id: params.track.trackId,
    video_id: params.track.videoId,
    track_title: params.track.title.slice(0, 100),
    track_artist: params.track.artist.slice(0, 100),
    source: params.track.source || 'youtube',
    app_country: params.appCountry,
    value: 1,
  };
  trackEvent('song_play', eventParams);
  sendBackendTelemetryBeacon('song_play', eventParams, { forwardToGa4: false });
}

export function trackSongListenDuration(
  params: {
    track: Ga4TrackInfo;
    listenSeconds: number;
    totalTrackListenSeconds: number;
    reason: 'milestone' | 'pause' | 'switch' | 'ended' | 'pagehide';
  },
  options?: { beacon?: boolean }
): void {
  const listenSec = Math.round(params.listenSeconds);
  if (listenSec < 1) return;

  const durationSec = Math.round(params.track.durationSec || 0);
  const completionPct =
    durationSec > 0
      ? Math.min(100, Math.round((params.totalTrackListenSeconds / durationSec) * 100))
      : undefined;

  const eventParams: GaParams = {
    track_id: params.track.trackId,
    video_id: params.track.videoId,
    track_title: params.track.title.slice(0, 100),
    track_artist: params.track.artist.slice(0, 100),
    listen_seconds: listenSec,
    total_track_listen_seconds: Math.round(params.totalTrackListenSeconds),
    track_duration_seconds: durationSec || undefined,
    completion_percent: completionPct,
    flush_reason: params.reason,
    engagement_time_msec: listenSec * 1000,
    value: listenSec,
  };

  trackEvent('song_listen_duration', eventParams, options);
  sendBackendTelemetryBeacon('song_listen_duration', eventParams, {
    forwardToGa4: Boolean(options?.beacon),
  });
}

export function startVisitDurationTracker(getContext: () => { activeView: string; appCountry: string }): () => void {
  if (!isBrowser()) return () => {};

  let visibleSinceMs = document.visibilityState === 'visible' ? Date.now() : null;
  let pendingSeconds = 0;
  let totalVisitSeconds = 0;

  const accumulate = () => {
    if (visibleSinceMs === null) return;
    const now = Date.now();
    const delta = (now - visibleSinceMs) / 1000;
    if (delta > 0) {
      pendingSeconds += delta;
      totalVisitSeconds += delta;
    }
    visibleSinceMs = now;
  };

  const flush = (reason: 'heartbeat' | 'hidden' | 'pagehide', beacon: boolean) => {
    accumulate();
    const durationSec = Math.round(pendingSeconds);
    if (durationSec < 1) return;
    pendingSeconds = 0;

    const ctx = getContext();
    const eventParams: GaParams = {
      duration_seconds: durationSec,
      total_visit_seconds: Math.round(totalVisitSeconds),
      page_path: window.location.pathname || '/',
      active_view: ctx.activeView,
      app_country: ctx.appCountry,
      flush_reason: reason,
      engagement_time_msec: durationSec * 1000,
      value: durationSec,
    };

    trackEvent('visit_duration', eventParams, { beacon });
    sendBackendTelemetryBeacon('visit_duration', eventParams, {
      forwardToGa4: beacon,
    });
  };

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      flush('heartbeat', false);
    }
  }, 60_000);

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      flush('hidden', true);
      visibleSinceMs = null;
    } else {
      visibleSinceMs = Date.now();
    }
  };

  const onPageHide = () => {
    flush('pagehide', true);
    visibleSinceMs = null;
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
  };
}

function resolveButtonSection(el: HTMLElement): string {
  const explicit = el.closest<HTMLElement>('[data-ga-section]')?.dataset.gaSection;
  if (explicit) return explicit;

  const dialog = el.closest('[role="dialog"]');
  if (dialog) return 'dialog';

  const landmark = el.closest('header, nav, footer, aside, section, main');
  if (landmark) {
    if (landmark.id) return slugifyLabel(landmark.id);
    return landmark.tagName.toLowerCase();
  }
  return 'page';
}

export function initButtonClickTracking(): () => void {
  if (!isBrowser()) return () => {};

  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const button = target.closest<HTMLElement>('button, [role="button"]');
    if (!button) return;
    if ((button as HTMLButtonElement).disabled || button.getAttribute('aria-disabled') === 'true') {
      return;
    }

    const explicitName = button.dataset.gaButton;
    const rawLabel =
      button.dataset.gaLabel ||
      button.getAttribute('aria-label') ||
      button.getAttribute('title') ||
      button.innerText?.replace(/\s+/g, ' ').trim() ||
      button.id ||
      'button';

    const buttonName = explicitName ? slugifyLabel(explicitName) : slugifyLabel(rawLabel);
    const section = resolveButtonSection(button);

    const eventParams: GaParams = {
      button_name: buttonName,
      button_label: rawLabel.slice(0, 80),
      button_section: section,
      page_path: window.location.pathname || '/',
      value: 1,
    };
    trackEvent('button_click', eventParams);
    sendBackendTelemetryBeacon('button_click', eventParams, { forwardToGa4: false });
  };

  // Capture phase ensures clicks that stopPropagation inside modals still get counted.
  document.addEventListener('click', onClick, true);
  return () => {
    document.removeEventListener('click', onClick, true);
  };
}
