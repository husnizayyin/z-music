import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  ChevronRight,
  CloudRain,
  Disc3,
  Globe,
  ListMusic,
  Loader2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Search,
  Shield,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Snowflake,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { HeroAtmosphere, type WeatherScene } from './components/HeroAtmosphere';
import { VaporText } from './components/VaporText';
import { SectionDividerTicks } from './components/SectionDividerTicks';
import { YouTubeMusicSearch } from './components/YouTubeMusicSearch';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { MusicDiscoveryHub } from './components/MusicDiscoveryHub';
import { AuthModal } from './components/AuthModal';
import { ProfileView } from './components/ProfileView';
import { CommunityView } from './components/CommunityView';
import { AdminRbacView } from './components/AdminRbacView';
import { useAuth } from './context/AuthContext';
import { cmsApi } from './lib/cmsApi';
import {
  initButtonClickTracking,
  startVisitDurationTracker,
  trackFavoriteSong,
  trackPageView,
  trackPlaylistCreated,
  trackSongListenDuration,
  trackSongPlay,
  trackVisitorSessionOnce,
  type Ga4TrackInfo,
} from './lib/analytics';
import { hasModuleAccess } from './types/auth';
import { formatTime } from './data/lyrics';
import {
  TRANSLATIONS,
  type CountryCode,
  type Language,
} from './i18n/translations';
import { useMusicPlayer } from './hooks/useMusicPlayer';
import {
  buildCuratedSnippets,
  type ActiveTrack,
  type LyricLine,
  type LyricsSource,
  type Playlist,
  type PlaylistItem,
  type PlaylistVisibility,
  type YtmSearchResult,
} from './types/music';

const WEATHER_ORDER: WeatherScene[] = ['aurora', 'rain', 'snow', 'godrays'];

const WEATHER_META: Record<
  WeatherScene,
  { label: string; desc: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  aurora: { label: 'Aurora', desc: 'WebGL Shader', Icon: Wind },
  rain: { label: 'Rain', desc: 'Umbrella Physics', Icon: CloudRain },
  snow: { label: 'Snow', desc: 'Wind & Drift', Icon: Snowflake },
  godrays: { label: 'God Rays', desc: 'Volumetric Light', Icon: Sun },
};

const STARTER_PLAYLIST_ITEMS: PlaylistItem[] = [
  {
    id: 'yt-E7kHvjvU6JY',
    source: 'youtube',
    videoId: 'E7kHvjvU6JY',
    title: 'Hati-Hati di Jalan',
    artist: 'Tulus',
    album: 'Manusia',
    durationSec: 242,
    durationText: '4:02',
    thumbnail: 'https://i.ytimg.com/vi/E7kHvjvU6JY/hqdefault.jpg',
  },
  {
    id: 'yt-kA-G2jB5tT4',
    source: 'youtube',
    videoId: 'kA-G2jB5tT4',
    title: 'Bertaut',
    artist: 'Nadin Amizah',
    album: 'Selamat Ulang Tahun',
    durationSec: 316,
    durationText: '5:16',
    thumbnail: 'https://i.ytimg.com/vi/kA-G2jB5tT4/hqdefault.jpg',
  },
];

const STORAGE_HISTORY_KEY = 'zmusic_history_v1';
const STORAGE_LANG_KEY = 'zmusic_lang_v1';
const STORAGE_COUNTRY_KEY = 'zmusic_country_v1';
const STORAGE_AUTONEXT_KEY = 'zmusic_autonext_v1';

type AppView = 'stage' | 'community' | 'profile' | 'admin';

function parseLocationRoute(): { view: AppView; profileUsername: string | null } {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/community') return { view: 'community', profileUsername: null };
  if (path === '/rbac') return { view: 'admin', profileUsername: null };
  if (path === '/profile') return { view: 'profile', profileUsername: null };
  if (path.startsWith('/u/')) {
    const uname = decodeURIComponent(path.slice(3)).trim().toLowerCase();
    if (uname) return { view: 'profile', profileUsername: uname };
  }
  return { view: 'stage', profileUsername: null };
}

function loadStoredLang(): Language {
  try {
    const raw = localStorage.getItem(STORAGE_LANG_KEY);
    if (raw === 'en' || raw === 'id') return raw;
  } catch {
    // ignore
  }
  return 'en';
}

function loadStoredCountry(): CountryCode {
  try {
    const raw = localStorage.getItem(STORAGE_COUNTRY_KEY);
    if (raw && ['ID', 'GLOBAL', 'US', 'JP', 'KR', 'GB', 'MY'].includes(raw)) {
      return raw as CountryCode;
    }
  } catch {
    // ignore
  }
  return 'ID';
}

function loadStoredAutoNext(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_AUTONEXT_KEY);
    if (raw === 'false') return false;
  } catch {
    // ignore
  }
  return true;
}

function loadStoredHistory(): PlaylistItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlaylistItem[];
    if (Array.isArray(parsed)) return parsed.filter((x) => x.source === 'youtube');
  } catch {
    // ignore
  }
  return [];
}

export default function App() {
  const { user, setUser, refreshUser, logout } = useAuth();
  const canAccessAdmin = hasModuleAccess(user, 'roles', 'read');

  const initialRoute = useMemo(() => parseLocationRoute(), []);
  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [profileUsername, setProfileUsername] = useState<string | null>(
    initialRoute.profileUsername
  );

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [lang, setLang] = useState<Language>(loadStoredLang);
  const [country, setCountry] = useState<CountryCode>(loadStoredCountry);
  const [autoNext, setAutoNext] = useState<boolean>(loadStoredAutoNext);
  const [isAutoNextLoading, setIsAutoNextLoading] = useState(false);

  const t = TRANSLATIONS[lang];

  const [weatherScene, setWeatherScene] = useState<WeatherScene>('aurora');
  const [autoMood, setAutoMood] = useState(true);

  const [activeTrack, setActiveTrack] = useState<ActiveTrack | null>(null);
  const [recentTracks, setRecentTracks] = useState<ActiveTrack[]>([]);
  const [lastPlayed, setLastPlayed] = useState<PlaylistItem[]>(loadStoredHistory);

  // Cached fallback pool from Discovery Hub for instant Auto Next fallback
  const fallbackPoolRef = useRef<YtmSearchResult[]>([]);

  // Account-backed Playlists & Play Queue (synced with Payload CMS)
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string>('');
  const [queue, setQueue] = useState<PlaylistItem[]>([]);
  const queueHydratedRef = useRef(false);

  // Drawers / Modals
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);

  // Lyrics sync offset (seconds, user-adjustable -5s to +5s)
  const [syncOffset, setSyncOffset] = useState(0);

  // Idle preview rotation before playback starts
  const [previewStep, setPreviewStep] = useState(0);
  const [previewPaused, setPreviewPaused] = useState(false);

  const openAuthModal = useCallback(
    (reason?: string, tab: 'login' | 'register' = 'login') => {
      setAuthModalReason(reason || null);
      setAuthModalTab(tab);
      setAuthModalOpen(true);
    },
    []
  );

  const navigateTo = useCallback((view: AppView, username?: string | null) => {
    setActiveView(view);
    if (view === 'profile') {
      const targetUname = username ?? null;
      setProfileUsername(targetUname);
      const nextUrl = targetUname ? `/u/${encodeURIComponent(targetUname)}` : '/profile';
      window.history.pushState({}, '', nextUrl);
    } else if (view === 'community') {
      window.history.pushState({}, '', '/community');
    } else if (view === 'admin') {
      window.history.pushState({}, '', '/rbac');
    } else {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationRoute();
      setActiveView(parsed.view);
      setProfileUsername(parsed.profileUsername);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const syncAccountData = useCallback(async () => {
    if (!user) {
      setPlaylists([]);
      setActivePlaylistId('');
      setQueue([]);
      queueHydratedRef.current = false;
      return;
    }
    try {
      const [plRes, qRes] = await Promise.all([
        cmsApi.getMyPlaylists(),
        cmsApi.getQueue().catch(() => ({ items: [], autoNext: true })),
      ]);
      setPlaylists(plRes.playlists);
      setActivePlaylistId((prev) =>
        plRes.playlists.some((p) => p.id === prev) ? prev : (plRes.playlists[0]?.id ?? '')
      );
      setQueue(qRes.items || []);
      if (typeof qRes.autoNext === 'boolean') {
        setAutoNext(qRes.autoNext);
      }
      queueHydratedRef.current = true;
    } catch {
      // ignore transient CMS errors
    }
  }, [user]);

  useEffect(() => {
    void syncAccountData();
  }, [syncAccountData]);

  // Persist user preferences & history
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COUNTRY_KEY, country);
    } catch {
      // ignore
    }
  }, [country]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTONEXT_KEY, String(autoNext));
    } catch {
      // ignore
    }
  }, [autoNext]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(lastPlayed));
    } catch {
      // ignore
    }
  }, [lastPlayed]);

  // Sync queue changes back to Payload CMS when authenticated
  useEffect(() => {
    if (!user || !queueHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      void cmsApi.saveQueue({ items: queue, autoNext }).catch(() => {});
    }, 300);
    return () => window.clearTimeout(timer);
  }, [user, queue, autoNext]);

  // Ref for auto-playing next track in queue or Auto Next when current track ends
  const playNextInQueueRef = useRef<() => void>(() => {});
  const flushListenDurationRef = useRef<
    (reason: 'milestone' | 'pause' | 'switch' | 'ended' | 'pagehide', beacon?: boolean) => void
  >(() => {});

  const player = useMusicPlayer(activeTrack, {
    onTrackEnded: () => {
      flushListenDurationRef.current('ended', false);
      playNextInQueueRef.current();
    },
    errorMessages: {
      restricted: t.hero.playbackRestricted,
      failed: t.hero.playbackFailed,
    },
  });

  // GA4: global button counting, visit duration, session start, and SPA page views
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const countryRef = useRef(country);
  countryRef.current = country;

  useEffect(() => {
    const stopButtons = initButtonClickTracking();
    const stopVisit = startVisitDurationTracker(() => ({
      activeView: activeViewRef.current,
      appCountry: countryRef.current,
    }));
    return () => {
      stopButtons();
      stopVisit();
    };
  }, []);

  useEffect(() => {
    trackVisitorSessionOnce({
      appCountry: country,
      language: lang,
      isAuthenticated: Boolean(user),
    });
    // Only record initial session entry once; subsequent auth/country updates flow on events.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const pagePath =
      activeView === 'profile'
        ? profileUsername
          ? `/u/${encodeURIComponent(profileUsername)}`
          : '/profile'
        : activeView === 'community'
          ? '/community'
          : activeView === 'admin'
            ? '/rbac'
            : '/';
    trackPageView({
      pagePath,
      activeView,
      appCountry: country,
      language: lang,
    });
  }, [activeView, profileUsername, country, lang]);

  // GA4: track active song listening duration per track
  const listenTrackRef = useRef<Ga4TrackInfo | null>(null);
  const listenStartedAtRef = useRef<number | null>(null);
  const listenPendingSecRef = useRef(0);
  const listenTotalSecRef = useRef(0);

  const flushListenDuration = useCallback(
    (reason: 'milestone' | 'pause' | 'switch' | 'ended' | 'pagehide', beacon = false) => {
      const current = listenTrackRef.current;
      if (listenStartedAtRef.current !== null) {
        const delta = (Date.now() - listenStartedAtRef.current) / 1000;
        if (delta > 0) {
          listenPendingSecRef.current += delta;
          listenTotalSecRef.current += delta;
        }
        listenStartedAtRef.current = reason === 'milestone' ? Date.now() : null;
      }
      if (!current || listenPendingSecRef.current < 1) return;
      const toSend = listenPendingSecRef.current;
      listenPendingSecRef.current = 0;
      trackSongListenDuration(
        {
          track: current,
          listenSeconds: toSend,
          totalTrackListenSeconds: listenTotalSecRef.current,
          reason,
        },
        { beacon }
      );
    },
    []
  );
  flushListenDurationRef.current = flushListenDuration;

  useEffect(() => {
    const prevTrack = listenTrackRef.current;
    const nextInfo: Ga4TrackInfo | null = activeTrack
      ? {
          trackId: activeTrack.id,
          videoId: activeTrack.videoId,
          title: activeTrack.title,
          artist: activeTrack.artist,
          album: activeTrack.album,
          source: activeTrack.source,
          durationSec: player.duration || activeTrack.duration,
        }
      : null;

    if (prevTrack && prevTrack.trackId !== nextInfo?.trackId) {
      flushListenDuration('switch', false);
      listenTotalSecRef.current = 0;
      listenPendingSecRef.current = 0;
    }
    listenTrackRef.current = nextInfo;
  }, [activeTrack, player.duration, flushListenDuration]);

  useEffect(() => {
    if (player.isPlaying && listenTrackRef.current) {
      if (listenStartedAtRef.current === null) {
        listenStartedAtRef.current = Date.now();
      }
      const id = window.setInterval(() => {
        flushListenDuration('milestone', false);
      }, 30_000);
      return () => window.clearInterval(id);
    }
    if (!player.isPlaying && listenStartedAtRef.current !== null) {
      flushListenDuration('pause', false);
    }
    return undefined;
  }, [player.isPlaying, flushListenDuration]);

  useEffect(() => {
    const onUnload = () => flushListenDuration('pagehide', true);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushListenDuration('pagehide', true);
      }
    };
    window.addEventListener('pagehide', onUnload);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onUnload);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flushListenDuration]);

  const recordHistory = useCallback((item: PlaylistItem) => {
    const stamped: PlaylistItem = { ...item, playedAt: Date.now() };
    setLastPlayed((prev) => [stamped, ...prev.filter((x) => x.id !== stamped.id)].slice(0, 12));
  }, []);

  // Load any YouTube Music PlaylistItem & fetch accurate lyrics
  const loadAndPlayItem = useCallback(
    async (item: PlaylistItem) => {
      setSyncOffset(0);
      if (!item.videoId) return;

      setLoadingTrackId(item.id);
      try {
        const params = new URLSearchParams({
          title: item.title,
          artist: item.artist,
          duration: String(item.durationSec || 0),
          videoId: item.videoId,
        });
        const res = await fetch(`/api/ytm/lyrics?${params.toString()}`);
        const data = (await res.json()) as {
          synced?: boolean;
          source?: LyricsSource;
          lines?: LyricLine[];
        };

        const lines: LyricLine[] =
          Array.isArray(data.lines) && data.lines.length > 0
            ? data.lines
            : [
                {
                  id: 'ytm-now',
                  time: 0,
                  endTime: item.durationSec || 210,
                  text: `${item.title} — ${item.artist}`,
                  section: 'Now Playing',
                  mood: 'aurora',
                  isInstrumental: true,
                },
              ];

        const vocalLines = lines.filter((l) => !l.isInstrumental);
        const closingQuote =
          vocalLines.length > 0
            ? vocalLines[vocalLines.length - 1].text
            : `${item.title} — ${item.artist}`;

        const nextTrack: ActiveTrack = {
          id: `yt-${item.videoId}`,
          source: 'youtube',
          title: item.title,
          artist: item.artist,
          album: item.album,
          duration: item.durationSec || 210,
          thumbnail: item.thumbnail,
          videoId: item.videoId,
          youtubeUrl: `https://music.youtube.com/watch?v=${item.videoId}`,
          lyrics: lines,
          lyricsSynced: Boolean(data.synced),
          lyricsSource: data.source || 'none',
          snippets: buildCuratedSnippets(lines),
          closingQuote,
        };

        setActiveTrack(nextTrack);
        setPreviewStep(0);
        recordHistory(item);
        trackSongPlay({
          track: {
            trackId: nextTrack.id,
            videoId: nextTrack.videoId,
            title: nextTrack.title,
            artist: nextTrack.artist,
            album: nextTrack.album,
            source: nextTrack.source,
            durationSec: nextTrack.duration,
          },
          appCountry: countryRef.current,
        });
        setRecentTracks((prev) =>
          [nextTrack, ...prev.filter((tItem) => tItem.id !== nextTrack.id)].slice(0, 8)
        );
      } finally {
        setLoadingTrackId(null);
      }
    },
    [recordHistory]
  );

  const ytmResultToPlaylistItem = useCallback(
    (item: YtmSearchResult): PlaylistItem => ({
      id: `yt-${item.videoId}`,
      source: 'youtube',
      videoId: item.videoId,
      title: item.title,
      artist: item.artist,
      album: item.album,
      durationSec: item.durationSec,
      durationText: item.durationText,
      thumbnail: item.thumbnail,
    }),
    []
  );

  const playAutoNextTrack = useCallback(async () => {
    if (isAutoNextLoading) return;
    setIsAutoNextLoading(true);
    try {
      const excludeIds = new Set<string>();
      if (activeTrack?.videoId) excludeIds.add(activeTrack.videoId);
      for (const h of lastPlayed.slice(0, 6)) {
        if (h.videoId) excludeIds.add(h.videoId);
      }

      let picked: YtmSearchResult | null = null;
      if (activeTrack) {
        const params = new URLSearchParams({
          videoId: activeTrack.videoId || '',
          title: activeTrack.title,
          artist: activeTrack.artist,
          country,
          exclude: Array.from(excludeIds).join(','),
        });
        try {
          const res = await fetch(`/api/ytm/related?${params.toString()}`);
          if (res.ok) {
            const data = (await res.json()) as { results?: YtmSearchResult[] };
            const list = Array.isArray(data.results) ? data.results : [];
            picked = list.find((r) => !excludeIds.has(r.videoId)) ?? list[0] ?? null;
          }
        } catch {
          // fall back to local discovery pool
        }
      }

      if (!picked && fallbackPoolRef.current.length > 0) {
        picked =
          fallbackPoolRef.current.find((r) => !excludeIds.has(r.videoId)) ??
          fallbackPoolRef.current[0];
      }

      if (picked) {
        await loadAndPlayItem(ytmResultToPlaylistItem(picked));
      } else {
        const fallbackStarter =
          STARTER_PLAYLIST_ITEMS.find((s) => s.id !== activeTrack?.id) ?? STARTER_PLAYLIST_ITEMS[0];
        await loadAndPlayItem(fallbackStarter);
      }
    } finally {
      setIsAutoNextLoading(false);
    }
  }, [
    isAutoNextLoading,
    activeTrack,
    lastPlayed,
    country,
    loadAndPlayItem,
    ytmResultToPlaylistItem,
  ]);

  const playNextInQueue = useCallback(() => {
    if (queue.length > 0) {
      const [nextItem, ...rest] = queue;
      setQueue(rest);
      void loadAndPlayItem(nextItem);
      return;
    }
    if (autoNext) {
      void playAutoNextTrack();
    }
  }, [queue, autoNext, loadAndPlayItem, playAutoNextTrack]);

  playNextInQueueRef.current = playNextInQueue;

  const handleSelectYtmTrack = async (item: YtmSearchResult) => {
    await loadAndPlayItem(ytmResultToPlaylistItem(item));
    setIsSearchOpen(false);
  };

  const handlePlayManyYtm = useCallback(
    (items: YtmSearchResult[]) => {
      if (items.length === 0) return;
      const mapped = items.map(ytmResultToPlaylistItem);
      const [first, ...rest] = mapped;
      if (user) {
        setQueue(rest);
      }
      setActiveView('stage');
      void loadAndPlayItem(first);
      document.getElementById('stage')?.scrollIntoView({ behavior: 'smooth' });
    },
    [user, ytmResultToPlaylistItem, loadAndPlayItem]
  );

  const handlePlayManyItems = useCallback(
    (items: PlaylistItem[]) => {
      if (items.length === 0) return;
      const [first, ...rest] = items;
      if (user) {
        setQueue(rest);
      }
      setActiveView('stage');
      void loadAndPlayItem(first);
      document.getElementById('stage')?.scrollIntoView({ behavior: 'smooth' });
    },
    [user, loadAndPlayItem]
  );

  const handleAddToQueue = (item: PlaylistItem) => {
    if (!user) {
      openAuthModal(t.auth.gateNotice, 'login');
      return;
    }
    setQueue((prev) => [...prev, item]);
  };

  const handleAddItemToPlaylist = async (plItem: PlaylistItem) => {
    if (!user) {
      openAuthModal(t.auth.gateNotice, 'login');
      return;
    }
    let target = playlists.find((p) => p.id === activePlaylistId) ?? playlists[0];
    try {
      if (!target) {
        const created = await cmsApi.createPlaylist({
          name: 'My Favorites',
          description: 'Saved tracks on Z Music',
          visibility: 'public',
          items: [plItem],
        });
        setPlaylists([created.playlist]);
        setActivePlaylistId(created.playlist.id);
        trackPlaylistCreated({
          playlistId: created.playlist.id,
          playlistName: created.playlist.name,
          visibility: created.playlist.visibility,
          initialTrackCount: 1,
        });
        trackFavoriteSong('add', {
          track: {
            trackId: plItem.id,
            videoId: plItem.videoId,
            title: plItem.title,
            artist: plItem.artist,
            album: plItem.album,
            source: plItem.source,
            durationSec: plItem.durationSec,
          },
          playlistId: created.playlist.id,
          playlistName: created.playlist.name,
        });
        return;
      }
      if (target.items.some((existing) => existing.id === plItem.id)) return;
      const nextItems = [...target.items, plItem];
      const updated = await cmsApi.updatePlaylist(target.id, { items: nextItems });
      setPlaylists((prev) =>
        prev.map((pl) => (pl.id === target.id ? updated.playlist : pl))
      );
      trackFavoriteSong('add', {
        track: {
          trackId: plItem.id,
          videoId: plItem.videoId,
          title: plItem.title,
          artist: plItem.artist,
          album: plItem.album,
          source: plItem.source,
          durationSec: plItem.durationSec,
        },
        playlistId: target.id,
        playlistName: target.name,
      });
    } catch {
      // ignore transient errors
    }
  };

  const handleAddYtmToPlaylist = (item: YtmSearchResult) => {
    void handleAddItemToPlaylist(ytmResultToPlaylistItem(item));
  };

  const handleMergeFallbackPool = useCallback((items: YtmSearchResult[]) => {
    if (items.length === 0) return;
    const seen = new Set(fallbackPoolRef.current.map((x) => x.videoId));
    const additions = items.filter((x) => !seen.has(x.videoId));
    if (additions.length > 0) {
      fallbackPoolRef.current = [...fallbackPoolRef.current, ...additions].slice(0, 30);
    }
  }, []);

  const handlePlayPlaylist = (playlist: Playlist) => {
    if (playlist.items.length === 0) return;
    const [first, ...rest] = playlist.items;
    if (user) {
      setQueue(rest);
    }
    setActiveView('stage');
    void loadAndPlayItem(first);
    setIsPlaylistOpen(false);
  };

  const handleCreatePlaylist = async (
    name: string,
    visibility: PlaylistVisibility = 'public'
  ) => {
    if (!user) {
      openAuthModal(t.auth.gateNotice, 'login');
      return;
    }
    try {
      const res = await cmsApi.createPlaylist({ name, visibility });
      setPlaylists((prev) => [res.playlist, ...prev]);
      setActivePlaylistId(res.playlist.id);
      trackPlaylistCreated({
        playlistId: res.playlist.id,
        playlistName: res.playlist.name,
        visibility: res.playlist.visibility,
        initialTrackCount: res.playlist.items.length,
      });
    } catch {
      // ignore
    }
  };

  const handleTogglePlaylistVisibility = async (playlist: Playlist) => {
    if (!user) {
      openAuthModal(t.auth.gateNotice, 'login');
      return;
    }
    const next: PlaylistVisibility =
      playlist.visibility === 'private' ? 'public' : 'private';
    try {
      const res = await cmsApi.updatePlaylist(playlist.id, { visibility: next });
      setPlaylists((prev) =>
        prev.map((pl) => (pl.id === playlist.id ? res.playlist : pl))
      );
    } catch {
      // ignore
    }
  };

  const handleDeletePlaylist = async (id: string) => {
    if (!user) {
      openAuthModal(t.auth.gateNotice, 'login');
      return;
    }
    try {
      await cmsApi.deletePlaylist(id);
      setPlaylists((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (activePlaylistId === id) {
          setActivePlaylistId(next[0]?.id ?? '');
        }
        return next;
      });
    } catch {
      // ignore
    }
  };

  const handleRemoveFromPlaylist = async (plId: string, itemId: string) => {
    if (!user) return;
    const target = playlists.find((p) => p.id === plId);
    if (!target) return;
    const removedItem = target.items.find((i) => i.id === itemId);
    const nextItems = target.items.filter((i) => i.id !== itemId);
    try {
      const res = await cmsApi.updatePlaylist(plId, { items: nextItems });
      setPlaylists((prev) =>
        prev.map((pl) => (pl.id === plId ? res.playlist : pl))
      );
      if (removedItem) {
        trackFavoriteSong('remove', {
          track: {
            trackId: removedItem.id,
            videoId: removedItem.videoId,
            title: removedItem.title,
            artist: removedItem.artist,
            album: removedItem.album,
            source: removedItem.source,
            durationSec: removedItem.durationSec,
          },
          playlistId: target.id,
          playlistName: target.name,
        });
      }
    } catch {
      // ignore
    }
  };

  const handleMoveQueueItem = (index: number, direction: -1 | 1) => {
    setQueue((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  // Keep document title in sync with active track
  useEffect(() => {
    document.title = activeTrack
      ? `${activeTrack.title} — ${activeTrack.artist} · Z Music`
      : t.footer.idleCaption;
  }, [activeTrack, t.footer.idleCaption]);

  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.style.setProperty('--theme-x', `${e.clientX}px`);
    document.documentElement.style.setProperty('--theme-y', `${e.clientY}px`);

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => void;
    };

    if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doc.startViewTransition(() => setTheme(nextTheme));
    } else {
      setTheme(nextTheme);
    }
  };

  const idleSlides = t.hero.idleSlides;

  const previewIndices = useMemo(() => {
    if (!activeTrack) return idleSlides.map((_, i) => i);
    const vocalIndices = activeTrack.lyrics
      .map((l, idx) => (!l.isInstrumental ? idx : -1))
      .filter((idx) => idx >= 0);
    return vocalIndices.length > 0 ? vocalIndices.slice(0, 10) : [0];
  }, [activeTrack, idleSlides]);

  useEffect(() => {
    if ((activeTrack && player.hasInteracted) || previewPaused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const id = window.setInterval(() => {
      setPreviewStep((prev) => (prev + 1) % previewIndices.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [activeTrack, player.hasInteracted, previewPaused, previewIndices.length]);

  const activeIdleSlide = idleSlides[previewStep % idleSlides.length];

  // Effective synced time with user syncOffset
  const effectiveTime = Math.max(0, player.currentTime + syncOffset);

  const activeIndex = useMemo(() => {
    if (!activeTrack) return 0;
    const lines = activeTrack.lyrics;
    if (lines.length === 0) return 0;

    if (!player.hasInteracted) {
      return previewIndices[previewStep % previewIndices.length] ?? 0;
    }

    let idx = 0;
    for (let i = 0; i < lines.length; i++) {
      if (effectiveTime >= lines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [activeTrack, player.hasInteracted, effectiveTime, previewIndices, previewStep]);

  const activeLine = activeTrack
    ? (activeTrack.lyrics[activeIndex] ?? {
        id: 'fallback',
        time: 0,
        endTime: activeTrack.duration,
        text: `${activeTrack.title} — ${activeTrack.artist}`,
        section: 'Now Playing',
        mood: 'aurora' as const,
        isInstrumental: true,
      })
    : null;
  const prevLine = activeTrack && activeIndex > 0 ? activeTrack.lyrics[activeIndex - 1] : null;
  const nextLine =
    activeTrack && activeIndex < activeTrack.lyrics.length - 1
      ? activeTrack.lyrics[activeIndex + 1]
      : null;

  const currentMood = activeLine ? activeLine.mood : activeIdleSlide.mood;

  useEffect(() => {
    if (!autoMood) return;
    setWeatherScene(currentMood);
  }, [currentMood, autoMood]);

  const handleSelectWeather = (scene: WeatherScene) => {
    setAutoMood(false);
    setWeatherScene(scene);
  };

  const cycleWeather = () => {
    setAutoMood(false);
    setWeatherScene((prev) => {
      const nextIdx = (WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length;
      return WEATHER_ORDER[nextIdx];
    });
  };

  const jumpLine = useCallback(
    (delta: number) => {
      if (!activeTrack || !player.hasInteracted) {
        setPreviewStep((prev) => (prev + delta + previewIndices.length) % previewIndices.length);
        return;
      }
      const targetIdx = Math.max(
        0,
        Math.min(activeTrack.lyrics.length - 1, activeIndex + delta)
      );
      const target = activeTrack.lyrics[targetIdx];
      if (target) {
        void player.seekTo(Math.max(0, target.time - syncOffset), player.isPlaying);
      }
    },
    [activeTrack, player, previewIndices.length, activeIndex, syncOffset]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPlaylistOpen(false);
        setIsSearchOpen((open) => !open);
        return;
      }
      if (isSearchOpen || isPlaylistOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (activeTrack) {
          void player.togglePlay();
        } else {
          void playAutoNextTrack();
        }
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        jumpLine(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        jumpLine(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchOpen, isPlaylistOpen, activeTrack, player, playAutoNextTrack, jumpLine]);

  const groupedSections = useMemo(() => {
    if (!activeTrack) return [];
    const groups: { section: string; mood: WeatherScene; lines: LyricLine[] }[] = [];
    for (const line of activeTrack.lyrics) {
      if (line.isInstrumental) continue;
      const last = groups[groups.length - 1];
      if (last && last.section === line.section) {
        last.lines.push(line);
      } else {
        groups.push({ section: line.section, mood: line.mood, lines: [line] });
      }
    }
    return groups;
  }, [activeTrack]);

  const activePlaylistName =
    playlists.find((p) => p.id === activePlaylistId)?.name ?? playlists[0]?.name ?? 'Playlist';

  const nextUpTrack = queue[0] ?? null;

  const progressPct =
    player.duration > 0 ? Math.min(100, (player.currentTime / player.duration) * 100) : 0;

  return (
    <div className="relative min-h-screen bg-[var(--p-bg)] text-[var(--p-fg)]">
      <div aria-hidden="true" className="grain-overlay" />
      {/* Offscreen YouTube IFrame Player Mount */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-[260px] -bottom-[260px] h-[200px] w-[200px] opacity-0"
      >
        <div ref={player.ytContainerRef} />
      </div>

      {/* YouTube Music Search Modal */}
      <YouTubeMusicSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        lang={lang}
        country={country}
        t={t}
        activeTrackId={activeTrack?.id ?? null}
        activePlaylistName={activePlaylistName}
        recentTracks={recentTracks}
        isLoadingTrackId={loadingTrackId ? loadingTrackId.replace(/^yt-/, '') : null}
        onSelectYtmTrack={(item) => {
          void handleSelectYtmTrack(item);
        }}
        onAddYtmToQueue={(item) => handleAddToQueue(ytmResultToPlaylistItem(item))}
        onAddYtmToPlaylist={handleAddYtmToPlaylist}
        onSelectRecentTrack={(track) => {
          setSyncOffset(0);
          setActiveTrack(track);
          setPreviewStep(0);
          setIsSearchOpen(false);
        }}
      />

      {/* Account Auth Modal (Sign In / Register) */}
      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        reasonMessage={authModalReason}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(signedInUser) => {
          setUser(signedInUser);
          setAuthModalReason(null);
        }}
        t={t}
      />

      {/* Playlist & Next to Play Slide-Over Drawer */}
      <PlaylistDrawer
        isOpen={isPlaylistOpen}
        onClose={() => setIsPlaylistOpen(false)}
        t={t}
        isAuthenticated={Boolean(user)}
        onRequireAuth={(reason) => openAuthModal(reason || t.auth.gateNotice, 'login')}
        activeTrack={activeTrack}
        isPlaying={player.isPlaying}
        loadingItemId={loadingTrackId}
        autoNext={autoNext}
        onToggleAutoNext={() => setAutoNext((v) => !v)}
        queue={queue}
        playlists={playlists}
        activePlaylistId={activePlaylistId}
        onSelectPlaylistId={setActivePlaylistId}
        onCreatePlaylist={(name, visibility) => void handleCreatePlaylist(name, visibility)}
        onTogglePlaylistVisibility={(pl) => void handleTogglePlaylistVisibility(pl)}
        onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
        onPlayItem={(item) => {
          setQueue((prev) => prev.filter((q) => q.id !== item.id));
          setActiveView('stage');
          void loadAndPlayItem(item);
        }}
        onPlayPlaylist={handlePlayPlaylist}
        onAddToQueue={handleAddToQueue}
        onRemoveFromQueue={(idx) => setQueue((prev) => prev.filter((_, i) => i !== idx))}
        onMoveQueueItem={handleMoveQueueItem}
        onClearQueue={() => setQueue([])}
        onRemoveFromPlaylist={(plId, itemId) => void handleRemoveFromPlaylist(plId, itemId)}
        onOpenSearch={() => setIsSearchOpen(true)}
      />

      {/* Floating Top Liquid-Glass Pill Navigation */}
      <header className="fixed top-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-[1120px] -translate-x-1/2">
        <nav
          aria-label={t.nav.ariaLabel}
          className="ui-glass flex items-center justify-between gap-2 rounded-full px-3 py-2 sm:px-4"
        >
          <button
            type="button"
            onClick={() => navigateTo('stage')}
            className="flex min-w-0 items-center gap-2.5 pl-1 text-left text-[13px] font-medium tracking-[-0.02em] text-[var(--p-fg)]"
          >
            {activeTrack?.thumbnail ? (
              <img
                src={activeTrack.thumbnail}
                alt={activeTrack.title}
                className="h-7 w-7 shrink-0 rounded-full border border-[var(--p-border)] object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--p-fg)] text-[var(--p-bg)]">
                {player.isPlaying ? (
                  <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                    <span className="animate-eq-1 h-full w-[2px] origin-bottom rounded-full bg-current" />
                    <span className="animate-eq-2 h-full w-[2px] origin-bottom rounded-full bg-current" />
                    <span className="animate-eq-3 h-full w-[2px] origin-bottom rounded-full bg-current" />
                  </span>
                ) : (
                  <Disc3 className="h-3.5 w-3.5 text-[var(--brand)]" />
                )}
              </span>
            )}
            <span className="hidden max-w-[140px] truncate font-semibold sm:inline">
              {activeTrack ? activeTrack.title : 'Z Music'}
            </span>
            <span className="hidden max-w-[120px] truncate font-mono text-[11px] text-[var(--p-muted)] xl:inline">
              · {activeTrack ? activeTrack.artist : lang === 'id' ? 'ruang dengar' : 'listening room'}
            </span>
          </button>

          <div className="hidden items-center gap-3.5 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)] lg:flex">
            <button
              type="button"
              onClick={() => navigateTo('stage')}
              className={`transition-colors hover:text-[var(--p-fg)] ${
                activeView === 'stage' ? 'text-[var(--p-fg)]' : ''
              }`}
            >
              {t.nav.stage}
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeView !== 'stage') {
                  navigateTo('stage');
                  setTimeout(() => {
                    document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                } else {
                  document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="transition-colors hover:text-[var(--p-fg)]"
            >
              {t.nav.discover}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('community')}
              className={`inline-flex items-center gap-1 transition-colors hover:text-[var(--p-fg)] ${
                activeView === 'community' ? 'text-[var(--brand-text)]' : ''
              }`}
            >
              <Users className="h-3 w-3" />
              <span>{t.nav.community}</span>
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navigateTo('profile', user.username)}
                className={`transition-colors hover:text-[var(--p-fg)] ${
                  activeView === 'profile' ? 'text-[var(--brand-text)]' : ''
                }`}
              >
                {t.nav.profile}
              </button>
            )}
            {canAccessAdmin && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className={`inline-flex items-center gap-1 transition-colors hover:text-[var(--p-fg)] ${
                  activeView === 'admin' ? 'text-[var(--brand-text)]' : ''
                }`}
              >
                <Shield className="h-3 w-3" />
                <span>{t.nav.admin}</span>
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label={t.nav.searchAria}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--p-fg)]/30"
            >
              <Search className="h-3.5 w-3.5 text-[var(--p-muted)]" />
              <span className="hidden sm:inline">{t.search.submit}</span>
              <kbd className="hidden rounded border border-[var(--p-border)] px-1 py-0.5 text-[9px] text-[var(--p-muted)] xl:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsPlaylistOpen(true)}
              aria-label={t.nav.playlistAria}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--p-fg)]/30"
            >
              <ListMusic className="h-3.5 w-3.5 text-[var(--p-muted)]" />
              <span className="hidden sm:inline">Playlist</span>
              {user && queue.length > 0 && (
                <span className="rounded-full bg-[var(--p-surface)] px-1.5 py-0.5 text-[10px] text-[var(--brand-text)]">
                  {queue.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeTrack) {
                  void player.togglePlay();
                } else {
                  void playAutoNextTrack();
                }
              }}
              aria-label={player.isPlaying ? t.nav.pauseAria : t.nav.playAria}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-3.5 font-mono text-[11px] font-medium text-[var(--p-bg)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {player.isBuffering || isAutoNextLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : player.isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{player.isPlaying ? t.nav.pause : t.nav.play}</span>
            </button>

            {/* Account Pill (Profile or Sign In) */}
            {user ? (
              <button
                type="button"
                onClick={() => navigateTo('profile', user.username)}
                aria-label="Open your profile"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--brand-text)]/40 bg-[var(--p-card)] px-3 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]"
              >
                <User className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                <span className="hidden max-w-[90px] truncate md:inline">@{user.username}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal(undefined, 'login')}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/60"
              >
                <User className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                <span>{t.nav.signIn}</span>
              </button>
            )}

            {/* Language Switcher (ID <-> EN) */}
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'id' ? 'en' : 'id'))}
              aria-label={t.nav.langSwitchAria}
              title={lang === 'id' ? 'Indonesia → English' : 'English → Indonesia'}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-2.5 font-mono text-[10.5px] font-medium text-[var(--p-muted)] transition-colors hover:border-[var(--p-fg)]/30 hover:text-[var(--p-fg)]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </nav>
      </header>

      {activeView === 'community' && (
        <CommunityView
          currentUser={user}
          onRequireAuth={(reason) => openAuthModal(reason || t.auth.gateNotice, 'login')}
          onSelectUsername={(uname) => navigateTo('profile', uname)}
          onBackToStage={() => navigateTo('stage')}
          onPlayItem={(item) => {
            setActiveView('stage');
            void loadAndPlayItem(item);
          }}
        />
      )}

      {activeView === 'profile' && (
        <ProfileView
          username={profileUsername || user?.username || 'nadia'}
          currentUser={user}
          onUserUpdated={(updated) => setUser(updated)}
          onSignOut={async () => {
            await logout();
            navigateTo('stage');
          }}
          onRequireAuth={(reason) => openAuthModal(reason || t.auth.gateNotice, 'login')}
          onSelectUsername={(uname) => navigateTo('profile', uname)}
          onBackToStage={() => navigateTo('stage')}
          onPlayPlaylist={handlePlayPlaylist}
          onPlayItem={(item) => {
            setActiveView('stage');
            void loadAndPlayItem(item);
          }}
          onPlaylistsChanged={() => void syncAccountData()}
        />
      )}

      {activeView === 'admin' && canAccessAdmin && (
        <AdminRbacView
          onBackToStage={() => navigateTo('stage')}
          onRbacChanged={refreshUser}
        />
      )}

      {activeView === 'stage' && (
        <>

      {/* =================== HERO SECTION: VAPOR-IN LYRIC STAGE + 4 ATMOSPHERE BACKGROUNDS =================== */}
      <section
        id="stage"
        aria-label="Hero Lyric Stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) cycleWeather();
        }}
        className="relative flex min-h-svh w-full flex-col justify-between overflow-hidden bg-[var(--p-bg)] px-6 pt-28 pb-24"
      >
        <HeroAtmosphere scene={weatherScene} theme={theme} />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 z-[1] w-full max-w-[1200px] -translate-x-1/2 border-x border-[var(--p-rail)]"
        />

        {/* Top Hero Metadata Strip */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1080px] flex-wrap items-center justify-between gap-3">
          {activeTrack && activeLine ? (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)]">
              <span className="inline-flex items-center gap-2 text-[var(--p-fg)]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    player.isPlaying ? 'bg-[var(--brand-text)]' : 'bg-[var(--p-muted)]/60'
                  }`}
                />
                {activeLine.section}
              </span>
              <span className="opacity-35">/</span>
              <span className="truncate">
                {activeTrack.artist} — {activeTrack.title}
              </span>
              <span className="hidden opacity-35 sm:inline">/</span>
              <span className="hidden tabular-nums sm:inline">{formatTime(player.duration)}</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)]">
              <span className="text-[var(--p-fg)]">{activeIdleSlide.kicker}</span>
              <span className="opacity-35">/</span>
              <span>{t.hero.idleTag}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {(!activeTrack || !player.hasInteracted) && (
              <button
                type="button"
                onClick={() => setPreviewPaused((p) => !p)}
                aria-label={previewPaused ? t.hero.resumePreviewAria : t.hero.pausePreviewAria}
                aria-pressed={previewPaused}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)]/70 px-3 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
              >
                {previewPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                <span>{previewPaused ? t.hero.resumePreview : t.hero.autoPreview}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAutoMood((prev) => !prev)}
              aria-pressed={autoMood}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[11px] transition-colors ${
                autoMood
                  ? 'border-[var(--p-fg)]/20 bg-[var(--p-card)]/80 text-[var(--p-fg)]'
                  : 'border-[var(--p-border)] bg-[var(--p-card)]/60 text-[var(--p-muted)] hover:text-[var(--p-fg)]'
              }`}
              title={t.hero.autoMoodTitle}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>
                {t.hero.autoMood} · {autoMood ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* Centerpiece Vapor-In Stage */}
        <div className="relative z-10 mx-auto my-auto flex w-full max-w-[1000px] flex-col items-center py-8 text-center">
          {activeTrack && activeLine ? (
            <>
              <div className="min-h-[28px] text-[14px] font-normal tracking-[-0.01em] text-[var(--p-muted)]/60 transition-opacity duration-500 sm:text-[16px]">
                {prevLine && !prevLine.isInstrumental ? prevLine.text : '\u00A0'}
              </div>

              <div className="my-5 flex min-h-[120px] items-center justify-center sm:min-h-[160px]">
                <h1
                  key={`${activeTrack.id}-${activeLine.id}-${player.hasInteracted ? 'audio' : previewStep}`}
                  className={`max-w-[900px] text-[clamp(30px,5.2vw,64px)] font-semibold leading-[1.08] tracking-[-0.04em] ${
                    activeLine.highlight
                      ? 'text-[var(--brand-text)]'
                      : activeLine.isInstrumental
                        ? 'text-[var(--p-muted)] font-normal italic text-[clamp(22px,3vw,34px)]'
                        : 'text-[var(--p-fg)]'
                  }`}
                >
                  <VaporText text={activeLine.text} staggerMs={26} />
                </h1>
              </div>

              <div className="min-h-[28px] text-[14px] font-normal tracking-[-0.01em] text-[var(--p-muted)]/55 transition-opacity duration-500 sm:text-[16px]">
                {nextLine && !nextLine.isInstrumental ? nextLine.text : '\u00A0'}
              </div>
            </>
          ) : (
            <>
              <div className="my-4 flex min-h-[120px] items-center justify-center sm:min-h-[155px]">
                <h1
                  key={`idle-${lang}-${previewStep}`}
                  className="max-w-[860px] text-[clamp(32px,5.2vw,64px)] font-semibold leading-[1.07] tracking-[-0.045em] text-[var(--p-fg)]"
                >
                  <VaporText text={activeIdleSlide.headline} staggerMs={24} />
                </h1>
              </div>

              <p className="min-h-[26px] max-w-[520px] text-[14.5px] font-normal leading-[1.55] tracking-[-0.01em] text-[var(--p-muted)] transition-opacity duration-500 sm:text-[15.5px]">
                {activeIdleSlide.subline}
              </p>
            </>
          )}

          {player.playbackError && (
            <div className="mt-4 flex max-w-[580px] items-center gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-left text-[12.5px] text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{player.playbackError}</span>
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="shrink-0 rounded-full border border-amber-400/40 px-2.5 py-1 font-mono text-[10px] text-amber-200 hover:bg-amber-400/15"
              >
                {t.hero.findOtherVersion}
              </button>
            </div>
          )}

          {/* Calm Command Trigger when idle OR Interactive Audio Player Dock when streaming */}
          {!activeTrack ? (
            <div className="mt-10 flex w-full max-w-[460px] flex-col items-center gap-4">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="group flex h-12 w-full items-center justify-between gap-3 rounded-full border border-[var(--p-border)] bg-[var(--p-card)]/90 px-4 text-left transition-colors hover:border-[var(--p-fg)]/30"
              >
                <span className="flex items-center gap-2.5 text-[14px] text-[var(--p-muted)] group-hover:text-[var(--p-fg)]">
                  <Search className="h-4 w-4 shrink-0" />
                  <span>{t.hero.idleSearchCta}…</span>
                </span>
                <kbd className="rounded-md border border-[var(--p-border)] bg-[var(--p-card-deep)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--p-muted)]">
                  ⌘K
                </kbd>
              </button>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[11.5px] text-[var(--p-muted)]">
                <button
                  type="button"
                  disabled={isAutoNextLoading || Boolean(loadingTrackId)}
                  onClick={() => void playAutoNextTrack()}
                  className="inline-flex items-center gap-1.5 text-[var(--p-fg)] transition-opacity hover:opacity-75 disabled:opacity-45"
                >
                  {isAutoNextLoading || loadingTrackId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                  <span>
                    {isAutoNextLoading || loadingTrackId
                      ? t.hero.idlePlayLoading
                      : t.hero.idlePlayCta}
                  </span>
                </button>

                <span className="opacity-30">·</span>

                <a
                  href="#discover"
                  className="inline-flex items-center gap-1 transition-colors hover:text-[var(--p-fg)]"
                >
                  <span>{t.hero.idleExploreCta}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-8 w-full max-w-[580px] rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)]/92 p-4 backdrop-blur-md">
            {/* Track Info Row */}
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--p-border)] pb-3">
              <div className="flex min-w-0 items-center gap-3 text-left">
                {activeTrack.thumbnail ? (
                  <img
                    src={activeTrack.thumbnail}
                    alt={activeTrack.title}
                    className="h-10 w-10 shrink-0 rounded-lg border border-[var(--p-border)] object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--brand-text)]">
                    <Disc3 className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-[var(--p-fg)]">
                    {activeTrack.title}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                    {activeTrack.artist} · {t.lyrics.sources[activeTrack.lyricsSource]}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaylistOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:border-[var(--brand-text)]/50 hover:text-[var(--p-fg)]"
                >
                  <ListMusic className="h-3 w-3 text-[var(--brand-text)]" />
                  <span>
                    {t.hero.queue} ({queue.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:border-[var(--brand-text)]/50 hover:text-[var(--p-fg)]"
                >
                  <Search className="h-3 w-3 text-[var(--brand-text)]" />
                  <span className="hidden sm:inline">{t.hero.changeSong}</span>
                </button>
              </div>
            </div>

            {/* Scrubber Bar */}
            <div className="flex items-center gap-3">
              <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[var(--p-muted)]">
                {formatTime(player.currentTime)}
              </span>

              <div className="relative flex flex-1 items-center">
                <input
                  type="range"
                  aria-label={t.hero.scrubberAria}
                  min={0}
                  max={player.duration || activeTrack.duration || 200}
                  step={0.1}
                  value={player.currentTime}
                  onChange={(e) => void player.seekTo(Number(e.target.value), player.isPlaying)}
                  className="studio-scrubber h-1 w-full cursor-pointer appearance-none rounded-full bg-[var(--p-surface)]"
                  style={{
                    background: `linear-gradient(to right, var(--brand-text) ${progressPct}%, var(--p-surface) ${progressPct}%)`,
                  }}
                />
              </div>

              <span className="w-10 text-left font-mono text-[11px] tabular-nums text-[var(--p-muted)]">
                {formatTime(player.duration)}
              </span>
            </div>

            {/* Playback Controls */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => player.setIsMuted((m) => !m)}
                aria-label={player.isMuted ? t.hero.unmuteAria : t.hero.muteAria}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
              >
                {player.isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => jumpLine(-1)}
                  aria-label={t.hero.prevLineAria}
                  title={t.hero.prevLineAria}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-fg)] transition-colors hover:bg-[var(--p-surface)]"
                >
                  <SkipBack className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void player.togglePlay()}
                  aria-label={player.isPlaying ? t.nav.pauseAria : `${t.hero.playTrack} ${activeTrack.title}`}
                  className="inline-flex h-11 min-h-[44px] items-center gap-2 rounded-full bg-[var(--p-fg)] px-6 text-[14px] font-medium text-[var(--p-bg)] transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
                >
                  {player.isBuffering ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : player.isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span>
                    {player.isBuffering
                      ? t.hero.loading
                      : player.isPlaying
                        ? t.hero.pauseTrack
                        : t.hero.playTrack}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpLine(1)}
                  aria-label={t.hero.nextLineAria}
                  title={t.hero.nextLineAria}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-fg)] transition-colors hover:bg-[var(--p-surface)]"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => player.setIsLooping((l) => !l)}
                aria-label={player.isLooping ? t.hero.loopOnAria : t.hero.loopOffAria}
                aria-pressed={player.isLooping}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  player.isLooping
                    ? 'border-[var(--brand-text)]/50 bg-[var(--p-card-deep)] text-[var(--brand-text)]'
                    : 'border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <Repeat className="h-4 w-4" />
              </button>
            </div>

            {/* Next to Play / Auto Next Strip inside Dock */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--p-border)] pt-3">
              {nextUpTrack ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPlaylistOpen(true)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
                  >
                    <span className="shrink-0 text-[var(--brand-text)]">{t.hero.nextLabel}</span>
                    <span className="truncate text-[var(--p-fg)]">{nextUpTrack.title}</span>
                    <span className="hidden truncate sm:inline">· {nextUpTrack.artist}</span>
                  </button>

                  <button
                    type="button"
                    onClick={playNextInQueue}
                    disabled={Boolean(loadingTrackId)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-2.5 py-1 font-mono text-[10px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/50"
                  >
                    <span>{t.hero.playNext}</span>
                    <ChevronRight className="h-3 w-3 text-[var(--brand-text)]" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setAutoNext((v) => !v)}
                    aria-pressed={autoNext}
                    title={t.hero.autoNextDesc}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] transition-colors ${
                      autoNext
                        ? 'border-[var(--brand-text)]/50 bg-[var(--p-surface)] text-[var(--brand-text)]'
                        : 'border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                    }`}
                  >
                    <Radio className="h-3 w-3" />
                    <span>{autoNext ? t.hero.autoNextActive : t.hero.autoNextOff}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void playAutoNextTrack()}
                    disabled={isAutoNextLoading || Boolean(loadingTrackId)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-2.5 py-1 font-mono text-[10px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/50 disabled:opacity-50"
                  >
                    {isAutoNextLoading ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin text-[var(--brand-text)]" />
                        <span>{t.hero.autoNextSearching}</span>
                      </>
                    ) : (
                      <>
                        <span>{t.hero.autoNextBtn}</span>
                        <ChevronRight className="h-3 w-3 text-[var(--brand-text)]" />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
          )}
        </div>

        {/* Bottom-Center Atmosphere Mode Switcher */}
        <div className="absolute bottom-6 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-full border border-[var(--p-border)] bg-[var(--p-card)]/85 p-1 backdrop-blur-md">
          {WEATHER_ORDER.map((mode) => {
            const { label, Icon } = WEATHER_META[mode];
            const active = weatherScene === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleSelectWeather(mode)}
                aria-pressed={active}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 font-mono text-[11px] transition-colors ${
                  active
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <SectionDividerTicks />

      {/* =================== SECTION 1: MUSIC DISCOVERY HUB (TOP COUNTRY, LAST PLAYED, DAILY DISCOVER, MIXED FOR YOU) =================== */}
      <MusicDiscoveryHub
        lang={lang}
        t={t}
        country={country}
        onChangeCountry={setCountry}
        activeTrackId={activeTrack?.id ?? null}
        loadingTrackId={loadingTrackId}
        lastPlayed={lastPlayed}
        onClearHistory={() => setLastPlayed([])}
        onPlayYtmTrack={(item) => {
          void loadAndPlayItem(ytmResultToPlaylistItem(item));
          document.getElementById('stage')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onPlayPlaylistItem={(item) => {
          void loadAndPlayItem(item);
          document.getElementById('stage')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onPlayManyYtm={handlePlayManyYtm}
        onPlayManyItems={handlePlayManyItems}
        onAddYtmToQueue={(item) => handleAddToQueue(ytmResultToPlaylistItem(item))}
        onAddItemToQueue={handleAddToQueue}
        onAddYtmToPlaylist={handleAddYtmToPlaylist}
        onAddItemToPlaylist={handleAddItemToPlaylist}
        onChartsLoaded={handleMergeFallbackPool}
        onDiscoverLoaded={handleMergeFallbackPool}
      />

      <SectionDividerTicks />

      {/* =================== SECTION 2: POTONGAN LIRIK PILIHAN =================== */}
      {activeTrack && activeTrack.snippets.length > 0 && (
        <>
          <section
            id="potongan"
            aria-label={t.snippets.heading}
            className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-20 sm:px-10"
          >
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
                  {t.snippets.eyebrow}
                </p>
                <h2 className="mt-2 text-[clamp(26px,3.2vw,40px)] font-semibold leading-[1.08] tracking-[-0.04em] text-[var(--p-fg)]">
                  {t.snippets.heading}
                </h2>
              </div>
              <p className="max-w-sm text-[14px] leading-[1.6] text-[var(--p-muted)]">
                {t.snippets.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeTrack.snippets.map((snippet) => {
                const MoodIcon = WEATHER_META[snippet.mood].Icon;
                const isCurrentSnippet =
                  player.hasInteracted &&
                  effectiveTime >= snippet.timestamp &&
                  effectiveTime < snippet.timestamp + 22;

                return (
                  <motion.button
                    key={snippet.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => {
                      void player.seekTo(Math.max(0, snippet.timestamp - syncOffset), true);
                      document.getElementById('stage')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`group flex flex-col justify-between rounded-2xl border p-6 text-left transition-colors ${
                      isCurrentSnippet
                        ? 'border-[var(--brand-text)]/60 bg-[var(--p-card)]'
                        : 'border-[var(--p-border)] bg-[var(--p-card)] hover:border-[var(--p-fg)]/30'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2 font-mono text-[11px] text-[var(--p-muted)]">
                      <span>{snippet.label}</span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-2.5 py-0.5 text-[10px]">
                        <MoodIcon className="h-3 w-3 text-[var(--brand-text)]" />
                        {formatTime(snippet.timestamp)}
                      </span>
                    </div>

                    <div className="my-6 space-y-1.5">
                      {snippet.lines.map((line, i) => (
                        <p
                          key={i}
                          className={`text-[18px] leading-[1.45] tracking-[-0.02em] sm:text-[20px] ${
                            i === snippet.lines.length - 1
                              ? 'font-semibold text-[var(--p-fg)]'
                              : 'font-normal text-[var(--p-muted)]'
                          }`}
                        >
                          {line}
                        </p>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--p-border)] pt-4 font-mono text-[11px] text-[var(--p-muted)]">
                      <span>{snippet.section}</span>
                      <span className="inline-flex items-center gap-1 text-[var(--p-fg)] transition-transform group-hover:translate-x-0.5">
                        <Play className="h-3 w-3 text-[var(--brand-text)]" />
                        {t.snippets.playFromHere}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>

          <SectionDividerTicks />
        </>
      )}

      {/* =================== SECTION 3: FULL SYNCED LYRICS TIMELINE =================== */}
      {activeTrack && (
        <>
          <section
            id="lirik"
            aria-label="Lirik Lengkap Tersinkronisasi"
            className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-20 sm:px-10"
          >
        <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
              {t.lyrics.eyebrowPrefix} · {t.lyrics.sources[activeTrack.lyricsSource]}
            </p>
            <h2 className="mt-2 text-[clamp(26px,3.2vw,40px)] font-semibold leading-[1.08] tracking-[-0.04em] text-[var(--p-fg)]">
              {activeTrack.title}
            </h2>
          </div>

          {/* Sync Offset Fine-Tuner */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-2 py-1 font-mono text-[11px]">
              <span className="px-1.5 text-[var(--p-muted)]">{t.lyrics.sync}</span>
              <button
                type="button"
                onClick={() => setSyncOffset((v) => Math.max(-5, Number((v - 0.5).toFixed(1))))}
                aria-label={t.lyrics.syncMinusAria}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--p-card-deep)] text-[var(--p-fg)] hover:bg-[var(--p-surface)]"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setSyncOffset(0)}
                title={t.lyrics.syncResetTitle}
                className="min-w-[44px] text-center text-[var(--brand-text)]"
              >
                {syncOffset > 0 ? `+${syncOffset.toFixed(1)}s` : `${syncOffset.toFixed(1)}s`}
              </button>
              <button
                type="button"
                onClick={() => setSyncOffset((v) => Math.min(5, Number((v + 0.5).toFixed(1))))}
                aria-label={t.lyrics.syncPlusAria}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--p-card-deep)] text-[var(--p-fg)] hover:bg-[var(--p-surface)]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {groupedSections.length > 0 ? (
          <div className="divide-y divide-[var(--p-border)] border-y border-[var(--p-border)]">
            {groupedSections.map((group) => {
              const GroupIcon = WEATHER_META[group.mood].Icon;
              return (
                <div
                  key={group.section}
                  className="grid grid-cols-1 gap-6 py-8 md:grid-cols-[200px_1fr]"
                >
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--p-fg)]">
                      {group.section}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--p-muted)]">
                      <GroupIcon className="h-3 w-3 text-[var(--brand-text)]" />
                      {WEATHER_META[group.mood].label}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    {group.lines.map((line) => {
                      const isActive =
                        player.hasInteracted && activeLine?.id === line.id;
                      return (
                        <button
                          key={line.id}
                          type="button"
                          onClick={() => void player.seekTo(Math.max(0, line.time - syncOffset), true)}
                          className={`group flex w-full items-baseline gap-4 rounded-xl px-3 py-2 text-left transition-colors ${
                            isActive
                              ? 'bg-[var(--p-surface)] text-[var(--p-fg)]'
                              : 'text-[var(--p-muted)] hover:bg-[var(--p-card)] hover:text-[var(--p-fg)]'
                          }`}
                        >
                          <span
                            className={`w-11 shrink-0 font-mono text-[11px] tabular-nums ${
                              isActive ? 'text-[var(--brand-text)]' : 'opacity-60'
                            }`}
                          >
                            {formatTime(line.time)}
                          </span>
                          <span
                            className={`text-[17px] leading-[1.45] tracking-[-0.02em] sm:text-[20px] ${
                              isActive ? 'font-semibold text-[var(--p-fg)]' : 'font-normal'
                            }`}
                          >
                            {line.text}
                          </span>
                          <AnimatePresence>
                            {isActive && (
                              <motion.span
                                initial={{ opacity: 0, scale: 0.6 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.6 }}
                                className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--brand)]"
                              />
                            )}
                          </AnimatePresence>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-8 text-center font-mono text-[12px] text-[var(--p-muted)]">
            {t.lyrics.unavailable}
          </div>
        )}
          </section>

          <SectionDividerTicks />
        </>
      )}
        </>
      )}

      {/* =================== FOOTER WITH HANDWRITTEN SIGNATURE QUOTE =================== */}
      <footer className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-16 sm:px-10">
        <div className="flex flex-col items-center text-center">
          <p
            key={activeTrack?.id ?? `idle-footer-${lang}`}
            className="animate-hw-wipe font-handwriting text-[clamp(28px,4vw,44px)] leading-[1.2] text-[var(--p-fg)]"
          >
            “{activeTrack ? activeTrack.closingQuote : t.footer.idleQuote}”
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 font-mono text-[11px] text-[var(--p-muted)]">
            <span>
              {activeTrack
                ? `${activeTrack.artist} — ${activeTrack.title}`
                : t.footer.idleCaption}
            </span>
            <span className="opacity-40">·</span>
            <a
              href={activeTrack ? activeTrack.youtubeUrl : 'https://music.youtube.com'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--p-fg)] transition-colors hover:text-[var(--brand-text)]"
            >
              <span>{t.footer.openInYtm}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
