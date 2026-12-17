import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveTrack } from '../types/music';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  mute: () => void;
  unMute: () => void;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
            onError?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

export function useMusicPlayer(
  track: ActiveTrack | null,
  options?: {
    onTrackEnded?: () => void;
    autoPlayToken?: number;
    errorMessages?: { restricted: string; failed: string };
  }
) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const pendingYtActionRef = useRef<{
    videoId: string;
    autoPlay: boolean;
    startAt?: number;
  } | null>(null);
  const isLoopingRef = useRef(false);
  const isMutedRef = useRef(false);
  const onTrackEndedRef = useRef(options?.onTrackEnded);
  onTrackEndedRef.current = options?.onTrackEnded;
  const errorMessagesRef = useRef(options?.errorMessages);
  errorMessagesRef.current = options?.errorMessages;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(track?.duration ?? 0);
  const [isMuted, setIsMuted] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  isLoopingRef.current = isLooping;
  isMutedRef.current = isMuted;

  const ensureYtPlayer = useCallback(async (videoId: string, autoPlay: boolean, startAt = 0) => {
    setPlaybackError(null);
    setIsBuffering(true);

    await loadYouTubeIframeApi();
    if (!window.YT?.Player || !ytContainerRef.current) return;

    if (ytPlayerRef.current && ytReadyRef.current) {
      if (autoPlay) {
        ytPlayerRef.current.loadVideoById(videoId, startAt);
      } else {
        ytPlayerRef.current.cueVideoById(videoId, startAt);
      }
      if (isMutedRef.current) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
      return;
    }

    pendingYtActionRef.current = { videoId, autoPlay, startAt };

    if (ytPlayerRef.current) return;

    ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
      height: 200,
      width: 200,
      videoId,
      playerVars: {
        autoplay: autoPlay ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: (e) => {
          ytReadyRef.current = true;
          const pending = pendingYtActionRef.current;
          pendingYtActionRef.current = null;
          if (isMutedRef.current) e.target.mute();
          const d = e.target.getDuration();
          if (Number.isFinite(d) && d > 0) setDuration(d);

          if (pending) {
            if (pending.autoPlay) {
              e.target.loadVideoById(pending.videoId, pending.startAt || 0);
            } else {
              e.target.cueVideoById(pending.videoId, pending.startAt || 0);
            }
          }
          setIsBuffering(false);
        },
        onStateChange: (e) => {
          const PS = window.YT?.PlayerState;
          if (!PS) return;
          if (e.data === PS.PLAYING) {
            setIsPlaying(true);
            setIsBuffering(false);
            setPlaybackError(null);
            const d = e.target.getDuration();
            if (Number.isFinite(d) && d > 0) setDuration(d);
          } else if (e.data === PS.PAUSED) {
            setIsPlaying(false);
            setIsBuffering(false);
          } else if (e.data === PS.BUFFERING) {
            setIsBuffering(true);
          } else if (e.data === PS.ENDED) {
            if (isLoopingRef.current) {
              e.target.seekTo(0, true);
              e.target.playVideo();
            } else {
              setIsPlaying(false);
              setIsBuffering(false);
              onTrackEndedRef.current?.();
            }
          }
        },
        onError: (e) => {
          setIsPlaying(false);
          setIsBuffering(false);
          if (e.data === 101 || e.data === 150) {
            setPlaybackError(
              errorMessagesRef.current?.restricted ||
                'Pemilik hak cipta membatasi pemutaran embed untuk versi lagu ini. Coba pilih versi Official Lyric / audio lain di pencarian.'
            );
          } else {
            setPlaybackError(
              errorMessagesRef.current?.failed ||
                'Gagal memuat audio dari YouTube Music. Coba pilih lagu lain.'
            );
          }
        },
      },
    });
  }, []);

  // React to active track switches
  useEffect(() => {
    setPlaybackError(null);
    setCurrentTime(0);
    setDuration(track?.duration || 200);

    if (!track) {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }

    if (track.source === 'local') {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      setIsBuffering(false);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        if ((options?.autoPlayToken ?? 0) > 0) {
          setHasInteracted(true);
          audioRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        } else {
          setIsPlaying(false);
        }
      }
    } else if (track.source === 'youtube' && track.videoId) {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setHasInteracted(true);
      void ensureYtPlayer(track.videoId, true, 0);
    }
  }, [track?.id, track?.source, track?.videoId, track?.duration, options?.autoPlayToken, ensureYtPlayer]);

  // Smooth RAF time polling while playing
  useEffect(() => {
    if (!isPlaying || !track) return;
    let raf = 0;
    const tick = () => {
      if (track.source === 'local' && audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      } else if (track.source === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        try {
          const t = ytPlayerRef.current.getCurrentTime();
          if (Number.isFinite(t)) setCurrentTime(t);
          const d = ytPlayerRef.current.getDuration();
          if (Number.isFinite(d) && d > 0) setDuration(d);
        } catch {
          // ignore transient iframe errors
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, track?.source]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (isMuted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // ignore
      }
    }
  }, [isMuted]);

  const togglePlay = useCallback(async () => {
    if (!track) return;
    setHasInteracted(true);
    setPlaybackError(null);

    if (track.source === 'local') {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      } else {
        audio.pause();
        setIsPlaying(false);
      }
      return;
    }

    if (track.source === 'youtube' && track.videoId) {
      if (!ytPlayerRef.current || !ytReadyRef.current) {
        void ensureYtPlayer(track.videoId, true, currentTime);
        return;
      }
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo();
        setIsPlaying(false);
      } else {
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
      }
    }
  }, [track, isPlaying, currentTime, ensureYtPlayer]);

  const seekTo = useCallback(
    async (seconds: number, autoPlay = true) => {
      if (!track) return;
      const clamped = Math.max(0, Math.min(seconds, duration || track.duration || 200));
      setCurrentTime(clamped);
      setHasInteracted(true);

      if (track.source === 'local') {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = clamped;
        if (autoPlay) {
          try {
            await audio.play();
            setIsPlaying(true);
          } catch {
            setIsPlaying(false);
          }
        }
        return;
      }

      if (track.source === 'youtube' && track.videoId) {
        if (!ytPlayerRef.current || !ytReadyRef.current) {
          void ensureYtPlayer(track.videoId, autoPlay, clamped);
          return;
        }
        ytPlayerRef.current.seekTo(clamped, true);
        if (autoPlay) {
          ytPlayerRef.current.playVideo();
          setIsPlaying(true);
        }
      }
    },
    [duration, track, ensureYtPlayer]
  );

  useEffect(() => {
    return () => {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
    };
  }, []);

  return {
    audioRef,
    ytContainerRef,
    isPlaying,
    setIsPlaying,
    isBuffering,
    hasInteracted,
    setHasInteracted,
    currentTime,
    setCurrentTime,
    duration,
    setDuration,
    isMuted,
    setIsMuted,
    isLooping,
    setIsLooping,
    playbackError,
    togglePlay,
    seekTo,
  };
}
