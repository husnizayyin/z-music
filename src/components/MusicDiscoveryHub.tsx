import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  CloudRain,
  Compass,
  Disc3,
  Globe,
  ListPlus,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Snowflake,
  Sparkles,
  Sun,
  Trash2,
  Wind,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  COUNTRIES,
  type CountryCode,
  type Language,
  type TranslationDict,
} from '../i18n/translations';
import type { CuratedMix, PlaylistItem, YtmSearchResult } from '../types/music';
import type { WeatherScene } from './HeroAtmosphere';

type DiscoveryTab = 'top' | 'recent' | 'daily' | 'mixes';

interface MusicDiscoveryHubProps {
  lang: Language;
  t: TranslationDict;
  country: CountryCode;
  onChangeCountry: (country: CountryCode) => void;
  activeTrackId: string | null;
  loadingTrackId: string | null;
  lastPlayed: PlaylistItem[];
  onClearHistory: () => void;
  onPlayYtmTrack: (item: YtmSearchResult) => void;
  onPlayPlaylistItem: (item: PlaylistItem) => void;
  onPlayManyYtm: (items: YtmSearchResult[]) => void;
  onPlayManyItems: (items: PlaylistItem[]) => void;
  onAddYtmToQueue: (item: YtmSearchResult) => void;
  onAddItemToQueue: (item: PlaylistItem) => void;
  onAddYtmToPlaylist: (item: YtmSearchResult) => void;
  onAddItemToPlaylist: (item: PlaylistItem) => void;
  onChartsLoaded?: (items: YtmSearchResult[]) => void;
  onDiscoverLoaded?: (items: YtmSearchResult[]) => void;
}

const MOOD_ICON: Record<WeatherScene, React.ComponentType<{ className?: string }>> = {
  aurora: Wind,
  rain: CloudRain,
  snow: Snowflake,
  godrays: Sun,
};

export function MusicDiscoveryHub({
  lang,
  t,
  country,
  onChangeCountry,
  activeTrackId,
  loadingTrackId,
  lastPlayed,
  onClearHistory,
  onPlayYtmTrack,
  onPlayPlaylistItem,
  onPlayManyYtm,
  onPlayManyItems,
  onAddYtmToQueue,
  onAddItemToQueue,
  onAddYtmToPlaylist,
  onAddItemToPlaylist,
  onChartsLoaded,
  onDiscoverLoaded,
}: MusicDiscoveryHubProps) {
  const [activeTab, setActiveTab] = useState<DiscoveryTab>('top');

  const [charts, setCharts] = useState<YtmSearchResult[]>([]);
  const [loadingCharts, setLoadingCharts] = useState(false);

  const [discover, setDiscover] = useState<YtmSearchResult[]>([]);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [discoverSeed, setDiscoverSeed] = useState(0);

  const [mixes, setMixes] = useState<CuratedMix[]>([]);
  const [loadingMixes, setLoadingMixes] = useState(false);
  const [selectedMixId, setSelectedMixId] = useState<string>('mix-chill');

  const [queuedFlash, setQueuedFlash] = useState<Record<string, boolean>>({});
  const [savedFlash, setSavedFlash] = useState<Record<string, boolean>>({});

  const recentArtistsCsv = lastPlayed
    .map((item) => item.artist)
    .filter((a, i, arr) => a && arr.indexOf(a) === i)
    .slice(0, 3)
    .join(',');

  // Fetch Top Music by Country
  useEffect(() => {
    let cancelled = false;
    setLoadingCharts(true);
    fetch(`/api/ytm/charts?country=${encodeURIComponent(country)}&lang=${lang}`)
      .then((res) => res.json())
      .then((data: { results?: YtmSearchResult[] }) => {
        if (cancelled) return;
        const list = Array.isArray(data.results) ? data.results : [];
        setCharts(list);
        onChartsLoaded?.(list);
      })
      .catch(() => {
        if (!cancelled) setCharts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingCharts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [country, lang, onChartsLoaded]);

  // Fetch Your Daily Discover
  useEffect(() => {
    let cancelled = false;
    setLoadingDiscover(true);
    const params = new URLSearchParams({
      country,
      lang,
      seed: String(discoverSeed),
    });
    if (recentArtistsCsv) params.set('artists', recentArtistsCsv);

    fetch(`/api/ytm/discover?${params.toString()}`)
      .then((res) => res.json())
      .then((data: { results?: YtmSearchResult[] }) => {
        if (cancelled) return;
        const list = Array.isArray(data.results) ? data.results : [];
        setDiscover(list);
        onDiscoverLoaded?.(list);
      })
      .catch(() => {
        if (!cancelled) setDiscover([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDiscover(false);
      });
    return () => {
      cancelled = true;
    };
  }, [country, lang, discoverSeed, recentArtistsCsv, onDiscoverLoaded]);

  // Fetch Mixed For You
  useEffect(() => {
    let cancelled = false;
    setLoadingMixes(true);
    const params = new URLSearchParams({ country, lang });
    if (recentArtistsCsv) params.set('artists', recentArtistsCsv);

    fetch(`/api/ytm/mixes?${params.toString()}`)
      .then((res) => res.json())
      .then((data: { mixes?: CuratedMix[] }) => {
        if (cancelled) return;
        const list = Array.isArray(data.mixes) ? data.mixes : [];
        setMixes(list);
        if (list.length > 0 && !list.some((m) => m.id === selectedMixId)) {
          setSelectedMixId(list[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setMixes([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMixes(false);
      });
    return () => {
      cancelled = true;
    };
  }, [country, lang, recentArtistsCsv]);

  const flashQueue = (id: string) => {
    setQueuedFlash((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      setQueuedFlash((prev) => ({ ...prev, [id]: false }));
    }, 1400);
  };

  const flashSave = (id: string) => {
    setSavedFlash((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      setSavedFlash((prev) => ({ ...prev, [id]: false }));
    }, 1400);
  };

  const selectedCountryOption = COUNTRIES.find((c) => c.code === country) ?? COUNTRIES[0];
  const selectedCountryLabel =
    lang === 'id' ? selectedCountryOption.labelId : selectedCountryOption.labelEn;

  const selectedMix = mixes.find((m) => m.id === selectedMixId) ?? mixes[0] ?? null;

  const renderYtmTrackCard = (item: YtmSearchResult, rank?: number) => {
    const itemId = `yt-${item.videoId}`;
    const isCurrent = activeTrackId === itemId;
    const isLoading = loadingTrackId === itemId;
    const isQueued = Boolean(queuedFlash[item.videoId]);
    const isSaved = Boolean(savedFlash[item.videoId]);

    return (
      <div
        key={item.videoId}
        className={`group flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
          isCurrent
            ? 'border-[var(--brand-text)]/60 bg-[var(--p-surface)]'
            : 'border-[var(--p-border)] bg-[var(--p-card)] hover:border-[var(--p-fg)]/25'
        }`}
      >
        <button
          type="button"
          disabled={Boolean(loadingTrackId)}
          onClick={() => onPlayYtmTrack(item)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          {typeof rank === 'number' && (
            <span className="w-6 shrink-0 text-center font-mono text-[11px] font-semibold tabular-nums text-[var(--p-muted)]">
              {String(rank).padStart(2, '0')}
            </span>
          )}
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)]">
            {item.thumbnail ? (
              <img
                src={item.thumbnail}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Disc3 className="h-5 w-5 text-[var(--p-muted)]" />
              </div>
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <Play className="h-4 w-4 text-white" />
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium text-[var(--p-fg)]">{item.title}</p>
            <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
              {item.artist}
              {item.durationText !== '—' ? ` · ${item.durationText}` : ''}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {isLoading ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin text-[var(--brand-text)]" />
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onAddYtmToQueue(item);
                  flashQueue(item.videoId);
                }}
                title={t.search.addToQueueTitle}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 font-mono text-[10px] transition-colors ${
                  isQueued
                    ? 'border-[var(--brand-text)] bg-[var(--brand)]/15 text-[var(--brand-text)]'
                    : 'border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                {isQueued ? <Check className="h-3 w-3" /> : <ListPlus className="h-3 w-3" />}
                <span className="hidden sm:inline">
                  {isQueued ? t.discovery.queueAdded : t.discovery.addQueue}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddYtmToPlaylist(item);
                  flashSave(item.videoId);
                }}
                title={t.discovery.savePlaylist}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                  isSaved
                    ? 'border-[var(--brand-text)] bg-[var(--brand)]/15 text-[var(--brand-text)]'
                    : 'border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                {isSaved ? <Check className="h-3 w-3" /> : <Plus className="h-3.5 w-3.5" />}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      id="discover"
      aria-label={t.discovery.heading}
      className="mx-auto w-full max-w-[1200px] border-x border-[var(--p-rail)] px-6 py-20 sm:px-10"
    >
      {/* Section Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
            {t.discovery.eyebrow}
          </p>
          <h2 className="mt-2 text-[clamp(26px,3.2vw,40px)] font-semibold leading-[1.08] tracking-[-0.04em] text-[var(--p-fg)]">
            {t.discovery.heading}
          </h2>
        </div>
        <p className="max-w-md text-[14px] leading-[1.6] text-[var(--p-muted)]">
          {t.discovery.subheading}
        </p>
      </div>

      {/* 4-Mode Discovery Navigation Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-1.5">
          {(
            [
              { id: 'top', label: t.discovery.topCountryTab, Icon: Globe, count: charts.length },
              {
                id: 'recent',
                label: t.discovery.lastPlayedTab,
                Icon: Clock,
                count: lastPlayed.length,
              },
              {
                id: 'daily',
                label: t.discovery.dailyDiscoverTab,
                Icon: Compass,
                count: discover.length,
              },
              {
                id: 'mixes',
                label: t.discovery.mixedForYouTab,
                Icon: Sparkles,
                count: mixes.length,
              },
            ] as const
          ).map(({ id, label, Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-mono text-[11px] transition-colors ${
                  active
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[var(--brand)]' : ''}`} />
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9.5px] ${
                      active
                        ? 'bg-[var(--p-bg)]/20 text-[var(--p-bg)]'
                        : 'bg-[var(--p-surface)] text-[var(--p-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Country Selector (applies to Top Country, Daily Discover, Mixed For You) */}
        <div className="flex flex-wrap items-center gap-1">
          {COUNTRIES.map((c) => {
            const active = c.code === country;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => onChangeCountry(c.code)}
                title={lang === 'id' ? c.labelId : c.labelEn}
                className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 font-mono text-[10.5px] transition-colors ${
                  active
                    ? 'border-[var(--brand-text)]/60 bg-[var(--p-surface)] text-[var(--p-fg)]'
                    : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <span>{c.flag}</span>
                <span className="hidden sm:inline">{c.code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =================== TAB 1: TOP MUSIC BY COUNTRY =================== */}
      {activeTab === 'top' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] px-5 py-4">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--p-fg)]">
                {selectedCountryOption.flag} {t.discovery.topCountryTitle}
              </h3>
              <p className="font-mono text-[11px] text-[var(--p-muted)]">
                {t.discovery.topCountrySubtitle} {selectedCountryLabel}
              </p>
            </div>
            {charts.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayManyYtm(charts)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)] transition-transform hover:scale-[1.02]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{t.discovery.playAll}</span>
              </button>
            )}
          </div>

          {loadingCharts ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] py-16 font-mono text-[12px] text-[var(--p-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-text)]" />
              <span>{t.discovery.loadingFeed}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {charts.map((track, idx) => renderYtmTrackCard(track, idx + 1))}
            </div>
          )}
        </div>
      )}

      {/* =================== TAB 2: LAST YOU PLAY =================== */}
      {activeTab === 'recent' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] px-5 py-4">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--p-fg)]">
                {t.discovery.lastPlayedTitle}
              </h3>
              <p className="font-mono text-[11px] text-[var(--p-muted)]">
                {t.discovery.lastPlayedSubtitle}
              </p>
            </div>
            {lastPlayed.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPlayManyItems(lastPlayed)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{t.discovery.playAll}</span>
                </button>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 font-mono text-[11px] text-[var(--p-muted)] hover:border-red-400/40 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.discovery.clearHistory}</span>
                </button>
              </div>
            )}
          </div>

          {lastPlayed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--p-border)] bg-[var(--p-card)]/50 px-6 py-14 text-center text-[13.5px] text-[var(--p-muted)]">
              {t.discovery.lastPlayedEmpty}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {lastPlayed.map((item) => {
                const isCurrent = activeTrackId === item.id;
                const isLoading = loadingTrackId === item.id;
                const isQueued = Boolean(queuedFlash[item.id]);
                const isSaved = Boolean(savedFlash[item.id]);

                return (
                  <div
                    key={item.id}
                    className={`group flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                      isCurrent
                        ? 'border-[var(--brand-text)]/60 bg-[var(--p-surface)]'
                        : 'border-[var(--p-border)] bg-[var(--p-card)] hover:border-[var(--p-fg)]/25'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={Boolean(loadingTrackId)}
                      onClick={() => onPlayPlaylistItem(item)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)]">
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--brand-text)]">
                            <Disc3 className="h-5 w-5" />
                          </div>
                        )}
                        <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin text-white" />
                          ) : (
                            <Play className="h-4 w-4 text-white" />
                          )}
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium text-[var(--p-fg)]">
                          {item.title}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                          {item.artist} · {item.durationText}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onAddItemToQueue(item);
                          flashQueue(item.id);
                        }}
                        title={t.search.addToQueueTitle}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 font-mono text-[10px] transition-colors ${
                          isQueued
                            ? 'border-[var(--brand-text)] bg-[var(--brand)]/15 text-[var(--brand-text)]'
                            : 'border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                        }`}
                      >
                        {isQueued ? <Check className="h-3 w-3" /> : <ListPlus className="h-3 w-3" />}
                        <span className="hidden sm:inline">
                          {isQueued ? t.discovery.queueAdded : t.discovery.addQueue}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onAddItemToPlaylist(item);
                          flashSave(item.id);
                        }}
                        title={t.discovery.savePlaylist}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          isSaved
                            ? 'border-[var(--brand-text)] bg-[var(--brand)]/15 text-[var(--brand-text)]'
                            : 'border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                        }`}
                      >
                        {isSaved ? <Check className="h-3 w-3" /> : <Plus className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================== TAB 3: YOUR DAILY DISCOVER =================== */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] px-5 py-4">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--p-fg)]">
                {t.discovery.dailyDiscoverTitle}
              </h3>
              <p className="font-mono text-[11px] text-[var(--p-muted)]">
                {t.discovery.dailyDiscoverSubtitle} · {selectedCountryLabel}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loadingDiscover}
                onClick={() => setDiscoverSeed((s) => s + 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 font-mono text-[11px] text-[var(--p-fg)] hover:border-[var(--brand-text)]/50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDiscover ? 'animate-spin' : ''}`} />
                <span>{t.discovery.refreshDiscover}</span>
              </button>
              {discover.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPlayManyYtm(discover)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{t.discovery.playAll}</span>
                </button>
              )}
            </div>
          </div>

          {loadingDiscover ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] py-16 font-mono text-[12px] text-[var(--p-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-text)]" />
              <span>{t.discovery.loadingFeed}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {discover.map((track) => renderYtmTrackCard(track))}
            </div>
          )}
        </div>
      )}

      {/* =================== TAB 4: MIXED FOR YOU =================== */}
      {activeTab === 'mixes' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] px-5 py-4">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--p-fg)]">
                {t.discovery.mixedForYouTitle}
              </h3>
              <p className="font-mono text-[11px] text-[var(--p-muted)]">
                {t.discovery.mixedForYouSubtitle}
              </p>
            </div>
          </div>

          {loadingMixes ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] py-16 font-mono text-[12px] text-[var(--p-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-text)]" />
              <span>{t.discovery.loadingFeed}</span>
            </div>
          ) : (
            <>
              {/* 4 Mix Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {mixes.map((mix) => {
                  const copy = t.discovery.mixes[mix.key];
                  const MoodIcon = MOOD_ICON[mix.mood];
                  const isSelected = selectedMix?.id === mix.id;
                  const thumbs = mix.tracks.slice(0, 4).map((tr) => tr.thumbnail).filter(Boolean);

                  return (
                    <motion.div
                      key={mix.id}
                      whileHover={{ y: -2 }}
                      onClick={() => setSelectedMixId(mix.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedMixId(mix.id);
                        }
                      }}
                      className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-colors ${
                        isSelected
                          ? 'border-[var(--brand-text)]/60 bg-[var(--p-surface)]'
                          : 'border-[var(--p-border)] bg-[var(--p-card)] hover:border-[var(--p-fg)]/30'
                      }`}
                    >
                      <div>
                        {/* 2x2 Mosaic Cover */}
                        <div className="mb-3.5 grid aspect-square w-full grid-cols-2 gap-1 overflow-hidden rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] p-1">
                          {[0, 1, 2, 3].map((idx) =>
                            thumbs[idx] ? (
                              <img
                                key={idx}
                                src={thumbs[idx]}
                                alt=""
                                loading="lazy"
                                className="h-full w-full rounded-md object-cover"
                              />
                            ) : (
                              <div
                                key={idx}
                                className="flex h-full w-full items-center justify-center rounded-md bg-[var(--p-card)]"
                              >
                                <Disc3 className="h-5 w-5 text-[var(--p-muted)]/40" />
                              </div>
                            )
                          )}
                        </div>

                        <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--brand-text)]">
                          <MoodIcon className="h-3 w-3" />
                          <span>
                            {mix.tracks.length} {t.discovery.tracksCount}
                          </span>
                        </div>
                        <h4 className="text-[15px] font-semibold text-[var(--p-fg)]">
                          {copy.title}
                        </h4>
                        <p className="mt-1 text-[12px] leading-[1.5] text-[var(--p-muted)]">
                          {copy.desc}
                        </p>
                      </div>

                      {mix.tracks.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMixId(mix.id);
                            onPlayManyYtm(mix.tracks);
                          }}
                          className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--p-fg)] font-mono text-[11px] font-medium text-[var(--p-bg)] transition-transform active:scale-[0.98]"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{t.discovery.playMix}</span>
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Selected Mix Tracklist */}
              {selectedMix && selectedMix.tracks.length > 0 && (
                <div className="space-y-3 border-t border-[var(--p-border)] pt-5">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
                      {t.discovery.mixes[selectedMix.key].title} · {selectedMix.tracks.length}{' '}
                      {t.discovery.tracksCount}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {selectedMix.tracks.map((track, idx) => renderYtmTrackCard(track, idx + 1))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
