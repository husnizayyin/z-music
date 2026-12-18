import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActiveTrack, Playlist, PlaylistVisibility, Track } from '@/shared/types/domain';
import {
  DUNIA_YANG_NANTI_LYRICS,
  LOCAL_FEATURED_TRACK,
  STARTER_TRACKS,
} from '@/features/lyrics/localLyrics';
import { Platform } from 'react-native';
import { fetchUpNextTracks } from '@/features/discovery/ytmService';
import { fetchLyricsForTrack } from '@/features/lyrics/lyricsService';
import { hasNativeAudio, nativeAudio } from './nativeAudioBridge';
import { youtubeIframeBridge } from './youtubeIframeBridge';

const PLAYLISTS_KEY = 'zmusic_playlists_v1';
const HISTORY_KEY = 'zmusic_history_v1';
const QUEUE_KEY = 'zmusic_queue_v1';

const DEFAULT_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-listening-room',
    name: 'Studio Listening Room',
    description: 'Pilihan tenang untuk dinikmati bersama lirik tersinkron.',
    visibility: 'public',
    items: STARTER_TRACKS.slice(0, 4),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

interface PlayerState {
  activeTrack: ActiveTrack | null;
  activeEngine: 'local' | 'youtube';
  isPlaying: boolean;
  isLoading: boolean;
  loadingTrackId: string | null;
  positionSec: number;
  durationSec: number;
  repeatOne: boolean;
  lyricsOffsetSec: number;
  error: string | null;

  queue: Track[];
  history: Track[];
  playlists: Playlist[];
  fallbackPool: Track[];

  hydrate: () => Promise<void>;
  initNativeListeners: () => () => void;
  setFallbackPool: (tracks: Track[]) => void;

  playTrack: (track: Track) => Promise<void>;
  playTracksList: (tracks: Track[], startIndex?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  toggleRepeatOne: () => Promise<void>;
  adjustLyricsOffset: (delta: number) => void;
  resetLyricsOffset: () => void;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;

  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (from: number, to: number) => void;
  clearQueue: () => void;
  clearHistory: () => void;

  createPlaylist: (name: string, description?: string, visibility?: PlaylistVisibility) => Playlist;
  deletePlaylist: (id: string) => void;
  togglePlaylistVisibility: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
}

const persistPlaylists = (playlists: Playlist[]) => {
  AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists)).catch(() => {});
};
const persistHistory = (history: Track[]) => {
  AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 30))).catch(() => {});
};
const persistQueue = (queue: Track[]) => {
  AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(0, 60))).catch(() => {});
};

let fallbackTimer: ReturnType<typeof setInterval> | null = null;

function stopFallbackTimer() {
  if (fallbackTimer) {
    clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  activeTrack: {
    ...LOCAL_FEATURED_TRACK,
    lyrics: DUNIA_YANG_NANTI_LYRICS,
    lyricsSynced: true,
    lyricsSource: 'local-vtt',
    closingQuote: 'Maka kudoakan kisah kita satu, di dunia yang nanti.',
  },
  activeEngine: 'local',
  isPlaying: false,
  isLoading: false,
  loadingTrackId: null,
  positionSec: 0,
  durationSec: LOCAL_FEATURED_TRACK.durationSec,
  repeatOne: false,
  lyricsOffsetSec: 0,
  error: null,

  queue: STARTER_TRACKS.slice(1, 4),
  history: [],
  playlists: DEFAULT_PLAYLISTS,
  fallbackPool: STARTER_TRACKS,

  hydrate: async () => {
    try {
      const [plRaw, histRaw, qRaw] = await Promise.all([
        AsyncStorage.getItem(PLAYLISTS_KEY),
        AsyncStorage.getItem(HISTORY_KEY),
        AsyncStorage.getItem(QUEUE_KEY),
      ]);
      const playlists = plRaw ? (JSON.parse(plRaw) as Playlist[]) : DEFAULT_PLAYLISTS;
      const history = histRaw ? (JSON.parse(histRaw) as Track[]) : [];
      const queue = qRaw ? (JSON.parse(qRaw) as Track[]) : STARTER_TRACKS.slice(1, 4);
      set({
        playlists: Array.isArray(playlists) && playlists.length > 0 ? playlists : DEFAULT_PLAYLISTS,
        history: Array.isArray(history) ? history : [],
        queue: Array.isArray(queue) ? queue : [],
      });
    } catch {
      // ignore
    }
  },

  initNativeListeners: () => {
    const unsubs = [
      nativeAudio.onProgress((state) => {
        if (get().activeEngine !== 'local') return;
        set((prev) => ({
          isPlaying: state.isPlaying,
          isLoading: state.isBuffering && prev.isLoading,
          positionSec: state.positionSec,
          durationSec: state.durationSec > 0 ? state.durationSec : prev.durationSec,
        }));
      }),
      nativeAudio.onTrackEnded(() => {
        if (get().activeEngine !== 'local') return;
        const s = get();
        if (s.repeatOne && s.activeTrack) {
          void s.seekTo(0);
          void nativeAudio.play();
        } else {
          void s.playNext();
        }
      }),
      nativeAudio.onRemoteNext(() => {
        void get().playNext();
      }),
      nativeAudio.onRemotePrevious(() => {
        void get().playPrevious();
      }),
      nativeAudio.onError((payload) => {
        if (get().activeEngine !== 'local') return;
        set({ error: payload.message, isLoading: false, loadingTrackId: null, isPlaying: false });
      }),
      youtubeIframeBridge.onProgress((state) => {
        if (get().activeEngine !== 'youtube') return;
        set((prev) => ({
          isPlaying: state.isPlaying,
          isLoading: state.isBuffering && !state.isPlaying && prev.isLoading,
          loadingTrackId: state.isPlaying ? null : prev.loadingTrackId,
          positionSec: state.positionSec,
          durationSec: state.durationSec > 0 ? state.durationSec : prev.durationSec,
        }));
      }),
      youtubeIframeBridge.onTrackEnded(() => {
        if (get().activeEngine !== 'youtube') return;
        const s = get();
        if (s.repeatOne && s.activeTrack) {
          youtubeIframeBridge.seekTo(0);
          youtubeIframeBridge.play();
          set({ positionSec: 0, isPlaying: true });
        } else {
          void s.playNext();
        }
      }),
      youtubeIframeBridge.onError((payload) => {
        if (get().activeEngine !== 'youtube') return;
        set({
          error: payload.message,
          isLoading: false,
          loadingTrackId: null,
          isPlaying: false,
        });
      }),
    ];
    return () => {
      stopFallbackTimer();
      for (const u of unsubs) u();
    };
  },

  setFallbackPool: (tracks) => {
    if (tracks.length > 0) {
      set({ fallbackPool: tracks });
    }
  },

  playTrack: async (track) => {
    stopFallbackTimer();
    const useYouTubeIframe = track.source === 'youtube' && Boolean(track.videoId);

    set({
      activeEngine: useYouTubeIframe ? 'youtube' : 'local',
      isLoading: true,
      loadingTrackId: track.id,
      error: null,
      positionSec: 0,
      lyricsOffsetSec: 0,
      durationSec: track.durationSec > 0 ? track.durationSec : 210,
      activeTrack: {
        ...track,
        lyrics: track.id === LOCAL_FEATURED_TRACK.id ? DUNIA_YANG_NANTI_LYRICS : [],
        lyricsSynced: track.id === LOCAL_FEATURED_TRACK.id,
        lyricsSource: track.id === LOCAL_FEATURED_TRACK.id ? 'local-vtt' : 'none',
        closingQuote:
          track.id === LOCAL_FEATURED_TRACK.id
            ? 'Maka kudoakan kisah kita satu, di dunia yang nanti.'
            : 'musik terasa lebih dekat saat setiap katanya terbaca.',
      },
    });

    // Update history immediately
    const prevHistory = get().history.filter((t) => t.id !== track.id);
    const nextHistory = [{ ...track, playedAt: Date.now() }, ...prevHistory].slice(0, 30);
    set({ history: nextHistory });
    persistHistory(nextHistory);

    // Fetch lyrics in parallel without blocking playback start
    void fetchLyricsForTrack(track).then((lyricsRes) => {
      if (get().activeTrack?.id !== track.id) return;
      set((prev) => {
        if (!prev.activeTrack) return prev;
        return {
          activeTrack: {
            ...prev.activeTrack,
            lyrics: lyricsRes.lyrics,
            lyricsSynced: lyricsRes.synced,
            lyricsSource: lyricsRes.source,
            closingQuote:
              track.id === LOCAL_FEATURED_TRACK.id
                ? 'Maka kudoakan kisah kita satu, di dunia yang nanti.'
                : lyricsRes.lyrics.find((l) => l.highlight)?.text ??
                  'musik terasa lebih dekat saat setiap katanya terbaca.',
          },
        };
      });
    });

    // YouTube tracks: play via official YouTube IFrame Player API (same as web)
    if (useYouTubeIframe && track.videoId) {
      // Populate smart YouTube Music Up Next radio in background
      void fetchUpNextTracks(track.videoId).then((related) => {
        if (related.length > 0 && get().activeTrack?.id === track.id) {
          set({ fallbackPool: related });
        }
      });

      if (hasNativeAudio) {
        void nativeAudio.stop();
      }
      if (Platform.OS !== 'web') {
        youtubeIframeBridge.loadAndPlay(track.videoId);
        return;
      }
      // Web preview fallback ticker
      set({ isLoading: false, loadingTrackId: null, isPlaying: true });
      fallbackTimer = setInterval(() => {
        const s = get();
        if (!s.isPlaying) return;
        const nextPos = s.positionSec + 0.25;
        if (nextPos >= s.durationSec) {
          void s.playNext();
        } else {
          set({ positionSec: nextPos });
        }
      }, 250);
      return;
    }

    // Local tracks: stop YouTube IFrame and play via native ExoPlayer
    youtubeIframeBridge.stop();
    const playableUri = track.audioUri ?? LOCAL_FEATURED_TRACK.audioUri ?? null;

    if (!playableUri) {
      set({
        isLoading: false,
        loadingTrackId: null,
        isPlaying: false,
        error: 'Sumber audio lokal tidak ditemukan.',
      });
      return;
    }

    if (hasNativeAudio) {
      try {
        await nativeAudio.loadAndPlay({
          id: track.id,
          uri: playableUri,
          title: track.title,
          artist: track.artist,
          album: track.album ?? 'Z Music',
          artworkUri: track.thumbnail ?? '',
          durationSec: track.durationSec || 210,
        });
        await nativeAudio.setRepeatOne(get().repeatOne);
        set({ isLoading: false, loadingTrackId: null, isPlaying: true });
      } catch (err) {
        set({
          isLoading: false,
          loadingTrackId: null,
          isPlaying: false,
          error: err instanceof Error ? err.message : 'Gagal memutar audio.',
        });
      }
    } else {
      set({ isLoading: false, loadingTrackId: null, isPlaying: true });
      fallbackTimer = setInterval(() => {
        const s = get();
        if (!s.isPlaying) return;
        const nextPos = s.positionSec + 0.25;
        if (nextPos >= s.durationSec) {
          void s.playNext();
        } else {
          set({ positionSec: nextPos });
        }
      }, 250);
    }
  },

  playTracksList: async (tracks, startIndex = 0) => {
    if (tracks.length === 0) return;
    const clamped = Math.max(0, Math.min(startIndex, tracks.length - 1));
    const first = tracks[clamped];
    const rest = tracks.slice(clamped + 1);
    set({ queue: rest });
    persistQueue(rest);
    await get().playTrack(first);
  },

  togglePlayPause: async () => {
    const s = get();
    if (!s.activeTrack) {
      await s.playTrack(LOCAL_FEATURED_TRACK);
      return;
    }

    if (s.positionSec === 0 && !s.isPlaying && !s.isLoading && s.activeTrack.id === LOCAL_FEATURED_TRACK.id) {
      // First play after cold launch
      await s.playTrack(s.activeTrack);
      return;
    }

    if (s.activeEngine === 'youtube') {
      if (s.isPlaying) {
        set({ isPlaying: false });
        youtubeIframeBridge.pause();
      } else {
        set({ isPlaying: true });
        youtubeIframeBridge.play();
      }
      return;
    }

    if (s.isPlaying) {
      set({ isPlaying: false });
      await nativeAudio.pause();
    } else {
      set({ isPlaying: true });
      await nativeAudio.play();
    }
  },

  seekTo: async (seconds) => {
    const clamped = Math.max(0, Math.min(seconds, get().durationSec || 210));
    set({ positionSec: clamped });
    if (get().activeEngine === 'youtube') {
      youtubeIframeBridge.seekTo(clamped);
    } else {
      await nativeAudio.seekTo(clamped);
    }
  },

  toggleRepeatOne: async () => {
    const next = !get().repeatOne;
    set({ repeatOne: next });
    if (get().activeEngine === 'local') {
      await nativeAudio.setRepeatOne(next);
    }
  },

  adjustLyricsOffset: (delta) => {
    set((s) => ({
      lyricsOffsetSec: Math.round((s.lyricsOffsetSec + delta) * 10) / 10,
    }));
  },

  resetLyricsOffset: () => set({ lyricsOffsetSec: 0 }),

  playNext: async () => {
    const s = get();
    if (s.queue.length > 0) {
      const [next, ...rest] = s.queue;
      set({ queue: rest });
      persistQueue(rest);
      await s.playTrack(next);
      return;
    }

    // Fallback pool auto-next
    const pool = s.fallbackPool.length > 0 ? s.fallbackPool : STARTER_TRACKS;
    const currentId = s.activeTrack?.id;
    const candidates = pool.filter((t) => t.id !== currentId);
    if (candidates.length > 0) {
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      await s.playTrack(next);
    }
  },

  playPrevious: async () => {
    const s = get();
    if (s.positionSec > 4) {
      await s.seekTo(0);
      return;
    }
    const prev = s.history[1];
    if (prev) {
      await s.playTrack(prev);
    } else {
      await s.seekTo(0);
    }
  },

  addToQueue: (track) => {
    const next = [...get().queue.filter((t) => t.id !== track.id), track];
    set({ queue: next });
    persistQueue(next);
  },

  removeFromQueue: (index) => {
    const next = get().queue.filter((_, idx) => idx !== index);
    set({ queue: next });
    persistQueue(next);
  },

  moveQueueItem: (from, to) => {
    const list = [...get().queue];
    if (to < 0 || to >= list.length) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    set({ queue: list });
    persistQueue(list);
  },

  clearQueue: () => {
    set({ queue: [] });
    persistQueue([]);
  },

  clearHistory: () => {
    set({ history: [] });
    persistHistory([]);
  },

  createPlaylist: (name, description = '', visibility = 'public') => {
    const now = new Date().toISOString();
    const pl: Playlist = {
      id: `pl-${Date.now()}`,
      name: name.trim(),
      description: description.trim(),
      visibility,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [pl, ...get().playlists];
    set({ playlists: next });
    persistPlaylists(next);
    return pl;
  },

  deletePlaylist: (id) => {
    const next = get().playlists.filter((p) => p.id !== id);
    set({ playlists: next });
    persistPlaylists(next);
  },

  togglePlaylistVisibility: (id) => {
    const next = get().playlists.map((p) =>
      p.id === id
        ? {
            ...p,
            visibility: (p.visibility === 'public' ? 'private' : 'public') as PlaylistVisibility,
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    set({ playlists: next });
    persistPlaylists(next);
  },

  addTrackToPlaylist: (playlistId, track) => {
    const next = get().playlists.map((p) => {
      if (p.id !== playlistId) return p;
      if (p.items.some((i) => i.id === track.id)) return p;
      return {
        ...p,
        items: [track, ...p.items],
        updatedAt: new Date().toISOString(),
      };
    });
    set({ playlists: next });
    persistPlaylists(next);
  },

  removeTrackFromPlaylist: (playlistId, trackId) => {
    const next = get().playlists.map((p) =>
      p.id === playlistId
        ? {
            ...p,
            items: p.items.filter((i) => i.id !== trackId),
            updatedAt: new Date().toISOString(),
          }
        : p
    );
    set({ playlists: next });
    persistPlaylists(next);
  },
}));
