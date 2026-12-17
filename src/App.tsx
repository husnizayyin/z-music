import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CloudRain,
  Disc3,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  Snowflake,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import songAudio from './assets/dunia-yang-nanti.mp3';
import { HeroAtmosphere, type WeatherScene } from './components/HeroAtmosphere';
import { VaporText } from './components/VaporText';
import { SectionDividerTicks } from './components/SectionDividerTicks';
import { YouTubeMusicSearch } from './components/YouTubeMusicSearch';
import {
  CURATED_SNIPPETS,
  LYRICS_TIMELINE,
  SONG_META,
  formatTime,
} from './data/lyrics';
import { useMusicPlayer } from './hooks/useMusicPlayer';
import {
  buildCuratedSnippets,
  type ActiveTrack,
  type LyricLine,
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

const DEFAULT_LOCAL_TRACK: ActiveTrack = {
  id: 'local-dunia-yang-nanti',
  source: 'local',
  title: SONG_META.title,
  artist: SONG_META.artist,
  album: 'Offline MP3 Asset',
  duration: SONG_META.duration,
  youtubeUrl: SONG_META.youtubeUrl,
  audioSrc: songAudio,
  lyrics: LYRICS_TIMELINE,
  lyricsSynced: true,
  snippets: CURATED_SNIPPETS,
  closingQuote: SONG_META.closingQuote,
};

const DEFAULT_PREVIEW_INDICES = [1, 8, 11, 13, 16, 18, 25, 36, 38];

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [weatherScene, setWeatherScene] = useState<WeatherScene>('aurora');
  const [autoMood, setAutoMood] = useState(true);

  const [activeTrack, setActiveTrack] = useState<ActiveTrack>(DEFAULT_LOCAL_TRACK);
  const [recentTracks, setRecentTracks] = useState<ActiveTrack[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);

  // Idle preview rotation before playback starts
  const [previewStep, setPreviewStep] = useState(0);
  const [previewPaused, setPreviewPaused] = useState(false);

  const player = useMusicPlayer(activeTrack);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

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

  // Preview indices for current track
  const previewIndices = useMemo(() => {
    if (activeTrack.id === DEFAULT_LOCAL_TRACK.id) return DEFAULT_PREVIEW_INDICES;
    const vocalIndices = activeTrack.lyrics
      .map((l, idx) => (!l.isInstrumental ? idx : -1))
      .filter((idx) => idx >= 0);
    return vocalIndices.length > 0 ? vocalIndices.slice(0, 10) : [0];
  }, [activeTrack]);

  // Idle lyric rotation before playback starts
  useEffect(() => {
    if (player.hasInteracted || previewPaused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const id = window.setInterval(() => {
      setPreviewStep((prev) => (prev + 1) % previewIndices.length);
    }, 3800);
    return () => window.clearInterval(id);
  }, [player.hasInteracted, previewPaused, previewIndices.length]);

  // Active lyric line index
  const activeIndex = useMemo(() => {
    const lines = activeTrack.lyrics;
    if (lines.length === 0) return 0;

    if (!player.hasInteracted) {
      return previewIndices[previewStep % previewIndices.length] ?? 0;
    }

    let idx = 0;
    for (let i = 0; i < lines.length; i++) {
      if (player.currentTime >= lines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [activeTrack.lyrics, player.hasInteracted, player.currentTime, previewIndices, previewStep]);

  const activeLine = activeTrack.lyrics[activeIndex] ?? {
    id: 'fallback',
    time: 0,
    endTime: activeTrack.duration,
    text: `${activeTrack.title} — ${activeTrack.artist}`,
    section: 'Now Playing',
    mood: 'aurora' as const,
    isInstrumental: true,
  };
  const prevLine = activeIndex > 0 ? activeTrack.lyrics[activeIndex - 1] : null;
  const nextLine =
    activeIndex < activeTrack.lyrics.length - 1 ? activeTrack.lyrics[activeIndex + 1] : null;

  // Auto-shift atmosphere based on active lyric mood
  useEffect(() => {
    if (!autoMood) return;
    setWeatherScene(activeLine.mood);
  }, [activeLine.mood, autoMood]);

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
      if (!player.hasInteracted) {
        setPreviewStep((prev) => (prev + delta + previewIndices.length) % previewIndices.length);
        return;
      }
      const targetIdx = Math.max(
        0,
        Math.min(activeTrack.lyrics.length - 1, activeIndex + delta)
      );
      const target = activeTrack.lyrics[targetIdx];
      if (target) {
        void player.seekTo(target.time, player.isPlaying);
      }
    },
    [player, previewIndices.length, activeTrack.lyrics, activeIndex]
  );

  // Select a track from YouTube Music search results & fetch its synced lyrics
  const handleSelectYtmTrack = async (item: YtmSearchResult) => {
    setLoadingTrackId(item.videoId);
    try {
      const params = new URLSearchParams({
        title: item.title,
        artist: item.artist,
        duration: String(item.durationSec || 0),
      });
      const res = await fetch(`/api/ytm/lyrics?${params.toString()}`);
      const data = (await res.json()) as {
        synced?: boolean;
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
        snippets: buildCuratedSnippets(lines),
        closingQuote,
      };

      setActiveTrack(nextTrack);
      setPreviewStep(0);
      setRecentTracks((prev) => [nextTrack, ...prev.filter((t) => t.id !== nextTrack.id)].slice(0, 8));
      setIsSearchOpen(false);
    } finally {
      setLoadingTrackId(null);
    }
  };

  // Global keyboard shortcuts: Cmd/Ctrl+K (Search), Space (Play/Pause), Left/Right (Prev/Next line)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((open) => !open);
        return;
      }
      if (isSearchOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        void player.togglePlay();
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
  }, [isSearchOpen, player, jumpLine]);

  // Group vocal lines by section for full lyrics view
  const groupedSections = useMemo(() => {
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
  }, [activeTrack.lyrics]);

  const progressPct =
    player.duration > 0 ? Math.min(100, (player.currentTime / player.duration) * 100) : 0;

  return (
    <div className="relative min-h-screen bg-[var(--p-bg)] text-[var(--p-fg)]">
      {/* Local HTML5 Audio Engine (Offline MP3 Asset) */}
      <audio
        ref={player.audioRef}
        src={DEFAULT_LOCAL_TRACK.audioSrc}
        preload="metadata"
        muted={player.isMuted}
        loop={player.isLooping}
        onLoadedMetadata={(e) => {
          if (activeTrack.source !== 'local') return;
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) player.setDuration(d);
        }}
        onTimeUpdate={(e) => {
          if (activeTrack.source === 'local') {
            player.setCurrentTime(e.currentTarget.currentTime);
          }
        }}
        onEnded={() => {
          if (activeTrack.source === 'local') player.setIsPlaying(false);
        }}
      />

      {/* Offscreen YouTube IFrame Player Mount (Non-zero 200x200 so browser never throttles audio) */}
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
        activeTrackId={activeTrack.id}
        defaultTrack={DEFAULT_LOCAL_TRACK}
        recentTracks={recentTracks}
        isLoadingTrackId={loadingTrackId}
        onSelectLocalDefault={() => {
          setActiveTrack(DEFAULT_LOCAL_TRACK);
          setPreviewStep(0);
          setIsSearchOpen(false);
        }}
        onSelectYtmTrack={(item) => {
          void handleSelectYtmTrack(item);
        }}
        onSelectRecentTrack={(track) => {
          setActiveTrack(track);
          setPreviewStep(0);
          setIsSearchOpen(false);
        }}
      />

      {/* Floating Top Liquid-Glass Pill Navigation (single glass surface — R-10 dose cap) */}
      <header className="fixed top-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-[860px] -translate-x-1/2">
        <nav
          aria-label="Navigasi Utama"
          className="ui-glass flex items-center justify-between gap-2 rounded-full px-3 py-2 sm:px-4"
        >
          <a
            href="#stage"
            className="flex min-w-0 items-center gap-2.5 pl-1 text-[13px] font-medium tracking-[-0.02em] text-[var(--p-fg)]"
          >
            {activeTrack.thumbnail ? (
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
                  <Disc3 className="h-3.5 w-3.5" />
                )}
              </span>
            )}
            <span className="hidden max-w-[160px] truncate sm:inline">{activeTrack.title}</span>
            <span className="hidden max-w-[120px] truncate font-mono text-[11px] text-[var(--p-muted)] md:inline">
              · {activeTrack.artist}
            </span>
          </a>

          <div className="hidden items-center gap-5 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)] lg:flex">
            <a href="#stage" className="transition-colors hover:text-[var(--p-fg)]">
              Stage
            </a>
            {activeTrack.snippets.length > 0 && (
              <a href="#potongan" className="transition-colors hover:text-[var(--p-fg)]">
                Potongan
              </a>
            )}
            <a href="#lirik" className="transition-colors hover:text-[var(--p-fg)]">
              Lirik
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Cari lagu di YouTube Music"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/50"
            >
              <Search className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              <span className="hidden sm:inline">YouTube Music</span>
              <span className="sm:hidden">Cari</span>
              <kbd className="hidden rounded border border-[var(--p-border)] px-1 py-0.5 text-[9px] text-[var(--p-muted)] md:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => void player.togglePlay()}
              aria-label={player.isPlaying ? 'Jeda lagu' : 'Putar lagu'}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-3.5 font-mono text-[11px] font-medium text-[var(--p-bg)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {player.isBuffering ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : player.isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{player.isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </nav>
      </header>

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

        {/* Architectural vertical framing rails */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 z-[1] w-full max-w-[1200px] -translate-x-1/2 border-x border-[var(--p-rail)]"
        />

        {/* Top Hero Metadata Strip */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1080px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3 py-1 text-[var(--p-fg)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  player.isPlaying ? 'bg-[var(--brand)] animate-pulse' : 'bg-[var(--p-muted)]'
                }`}
              />
              {activeLine.section}
            </span>
            <span className="rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-2.5 py-1 text-[10px] text-[var(--brand-text)]">
              {activeTrack.source === 'youtube' ? 'YOUTUBE MUSIC' : 'LOCAL MP3'}
            </span>
            <span className="truncate">
              {activeTrack.artist} · {activeTrack.title}
            </span>
            <span className="hidden opacity-40 sm:inline">/</span>
            <span className="hidden sm:inline">{formatTime(player.duration)}</span>
          </div>

          <div className="flex items-center gap-2">
            {!player.hasInteracted && (
              <button
                type="button"
                onClick={() => setPreviewPaused((p) => !p)}
                aria-label={previewPaused ? 'Lanjutkan rotasi lirik' : 'Jeda rotasi lirik'}
                aria-pressed={previewPaused}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
              >
                {previewPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                <span>{previewPaused ? 'Resume Preview' : 'Auto Preview'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAutoMood((prev) => !prev)}
              aria-pressed={autoMood}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[11px] transition-colors ${
                autoMood
                  ? 'border-[var(--brand-text)]/40 bg-[var(--p-card)] text-[var(--brand-text)]'
                  : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
              }`}
              title="Sinkronkan latar cuaca dengan suasana lirik"
            >
              <Sparkles className="h-3 w-3" />
              <span>Auto Mood {autoMood ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Centerpiece Vapor-In Lyric Showcase */}
        <div className="relative z-10 mx-auto my-auto flex w-full max-w-[1040px] flex-col items-center py-10 text-center">
          {/* Previous Lyric Line */}
          <div className="min-h-[28px] text-[14px] font-normal tracking-[-0.01em] text-[var(--p-muted)]/60 transition-opacity duration-500 sm:text-[16px]">
            {prevLine && !prevLine.isInstrumental ? prevLine.text : '\u00A0'}
          </div>

          {/* Active Lyric Line with Per-Character Vapor-In Animation */}
          <div className="my-5 flex min-h-[120px] items-center justify-center sm:min-h-[168px]">
            <h1
              key={`${activeTrack.id}-${activeLine.id}-${player.hasInteracted ? 'audio' : previewStep}`}
              className={`max-w-[920px] text-[clamp(30px,5.2vw,66px)] font-semibold leading-[1.08] tracking-[-0.04em] ${
                activeLine.highlight
                  ? 'text-[var(--brand-text)]'
                  : activeLine.isInstrumental
                    ? 'text-[var(--p-muted)] font-normal italic text-[clamp(22px,3vw,36px)]'
                    : 'text-[var(--p-fg)]'
              }`}
            >
              <VaporText text={activeLine.text} staggerMs={26} />
            </h1>
          </div>

          {/* Next Lyric Line Preview */}
          <div className="min-h-[28px] text-[14px] font-normal tracking-[-0.01em] text-[var(--p-muted)]/55 transition-opacity duration-500 sm:text-[16px]">
            {nextLine && !nextLine.isInstrumental ? nextLine.text : '\u00A0'}
          </div>

          {/* Embed Restriction / Playback Error Banner */}
          {player.playbackError && (
            <div className="mt-4 flex max-w-[560px] items-center gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-left text-[12.5px] text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{player.playbackError}</span>
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="shrink-0 rounded-full border border-amber-400/40 px-2.5 py-1 font-mono text-[10px] text-amber-200 hover:bg-amber-400/15"
              >
                Cari Versi Lain
              </button>
            </div>
          )}

          {/* Interactive Audio Player Dock */}
          <div className="mt-8 w-full max-w-[580px] rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)]/90 p-4 shadow-sm backdrop-blur-md">
            {/* Track Info Row inside Dock */}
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
                    {activeTrack.artist}
                    {activeTrack.lyricsSynced ? ' · Synced LRC' : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:border-[var(--brand-text)]/50 hover:text-[var(--p-fg)]"
              >
                <Search className="h-3 w-3 text-[var(--brand-text)]" />
                <span>Ganti Lagu</span>
              </button>
            </div>

            {/* Scrubber Bar */}
            <div className="flex items-center gap-3">
              <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[var(--p-muted)]">
                {formatTime(player.currentTime)}
              </span>

              <div className="relative flex flex-1 items-center">
                <input
                  type="range"
                  aria-label="Posisi waktu lagu"
                  min={0}
                  max={player.duration || activeTrack.duration || 200}
                  step={0.1}
                  value={player.currentTime}
                  onChange={(e) => void player.seekTo(Number(e.target.value), player.isPlaying)}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--p-surface)] accent-[var(--brand)]"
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
                aria-label={player.isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
              >
                {player.isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => jumpLine(-1)}
                  aria-label="Baris lirik sebelumnya"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-fg)] transition-colors hover:bg-[var(--p-surface)]"
                >
                  <SkipBack className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void player.togglePlay()}
                  aria-label={player.isPlaying ? 'Jeda lagu' : `Putar lagu ${activeTrack.title}`}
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
                      ? 'Memuat…'
                      : player.isPlaying
                        ? 'Jeda Lagu'
                        : 'Putar Lagu'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpLine(1)}
                  aria-label="Baris lirik berikutnya"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-fg)] transition-colors hover:bg-[var(--p-surface)]"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => player.setIsLooping((l) => !l)}
                aria-label={player.isLooping ? 'Matikan ulangi lagu' : 'Ulangi lagu'}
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
          </div>
        </div>

        {/* Bottom-Center Atmosphere Mode Switcher Pill */}
        <div className="absolute bottom-6 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-[var(--p-border)] bg-[var(--p-card)] p-1 shadow-sm">
          {WEATHER_ORDER.map((mode) => {
            const { label, Icon } = WEATHER_META[mode];
            const active = weatherScene === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleSelectWeather(mode)}
                aria-pressed={active}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 font-mono text-[11px] transition-colors ${
                  active
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[var(--brand)]' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <SectionDividerTicks />

      {/* =================== SECTION 2: POTONGAN LIRIK PILIHAN =================== */}
      {activeTrack.snippets.length > 0 && (
        <>
          <section
            id="potongan"
            aria-label="Potongan Lirik Pilihan"
            className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-20 sm:px-10"
          >
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
                  01 · Potongan Lirik Pilihan
                </p>
                <h2 className="mt-2 text-[clamp(26px,3.2vw,40px)] font-semibold leading-[1.08] tracking-[-0.04em] text-[var(--p-fg)]">
                  Bait yang paling membekas.
                </h2>
              </div>
              <p className="max-w-sm text-[14px] leading-[1.6] text-[var(--p-muted)]">
                Klik salah satu kartu potongan lirik di bawah untuk langsung melompat ke momen lagu
                dan menyaksikan animasi vapor-in di panggung utama.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeTrack.snippets.map((snippet) => {
                const MoodIcon = WEATHER_META[snippet.mood].Icon;
                const isCurrentSnippet =
                  player.hasInteracted &&
                  player.currentTime >= snippet.timestamp &&
                  player.currentTime < snippet.timestamp + 22;

                return (
                  <motion.button
                    key={snippet.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => {
                      void player.seekTo(snippet.timestamp, true);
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
                        Putar dari sini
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
      <section
        id="lirik"
        aria-label="Lirik Lengkap Tersinkronisasi"
        className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-20 sm:px-10"
      >
        <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
              02 · {activeTrack.lyricsSynced ? 'Lirik Tersinkronisasi' : 'Lirik Lagu'}
            </p>
            <h2 className="mt-2 text-[clamp(26px,3.2vw,40px)] font-semibold leading-[1.08] tracking-[-0.04em] text-[var(--p-fg)]">
              {activeTrack.title}
            </h2>
          </div>
          <p className="font-mono text-[11px] text-[var(--p-muted)]">
            Tekan <kbd className="rounded border border-[var(--p-border)] px-1.5 py-0.5">⌘K</kbd>{' '}
            untuk cari lagu YouTube Music ·{' '}
            <kbd className="rounded border border-[var(--p-border)] px-1.5 py-0.5">Space</kbd>{' '}
            Play/Pause
          </p>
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
                      const isActive = player.hasInteracted && activeLine.id === line.id;
                      return (
                        <button
                          key={line.id}
                          type="button"
                          onClick={() => void player.seekTo(line.time, true)}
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
            Lirik untuk lagu ini belum tersedia di database publik, namun audio YouTube Music tetap
            bisa diputar di panggung utama.
          </div>
        )}
      </section>

      <SectionDividerTicks />

      {/* =================== FOOTER WITH HANDWRITTEN SIGNATURE QUOTE =================== */}
      <footer className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-16 sm:px-10">
        <div className="flex flex-col items-center text-center">
          <p
            key={activeTrack.id}
            className="animate-hw-wipe font-handwriting text-[clamp(28px,4vw,44px)] leading-[1.2] text-[var(--p-fg)]"
          >
            “{activeTrack.closingQuote}”
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 font-mono text-[11px] text-[var(--p-muted)]">
            <span>
              {activeTrack.artist} — {activeTrack.title}
            </span>
            <span className="opacity-40">·</span>
            <a
              href={activeTrack.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--p-fg)] transition-colors hover:text-[var(--brand-text)]"
            >
              <span>
                {activeTrack.source === 'youtube'
                  ? 'Buka di YouTube Music'
                  : 'Official YouTube Lyrics Video'}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
