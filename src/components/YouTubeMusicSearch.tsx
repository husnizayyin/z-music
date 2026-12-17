import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Disc3,
  Link2,
  ListPlus,
  Loader2,
  Music2,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  extractYouTubeVideoId,
  type ActiveTrack,
  type YtmSearchResult,
} from '../types/music';
import type { CountryCode, Language, TranslationDict } from '../i18n/translations';

interface YouTubeMusicSearchProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  country: CountryCode;
  t: TranslationDict;
  activeTrackId: string;
  activePlaylistName: string;
  defaultTrack: ActiveTrack;
  recentTracks: ActiveTrack[];
  isLoadingTrackId: string | null;
  onSelectLocalDefault: () => void;
  onSelectYtmTrack: (item: YtmSearchResult) => void;
  onAddYtmToQueue: (item: YtmSearchResult) => void;
  onAddYtmToPlaylist: (item: YtmSearchResult) => void;
  onSelectRecentTrack: (track: ActiveTrack) => void;
}

const QUICK_PICKS = [
  'Raim Laode Komang',
  'Tulus Hati Hati di Jalan',
  'Bernadya Satu Bulan',
  'Hindia Evaluasi',
  'Nadin Amizah Bertaut',
  'Sal Priadi Gala Bunga Matahari',
  'Coldplay Yellow',
  'Sheila on 7 Dan',
];

export function YouTubeMusicSearch({
  isOpen,
  onClose,
  lang,
  country,
  t,
  activeTrackId,
  activePlaylistName,
  defaultTrack,
  recentTracks,
  isLoadingTrackId,
  onSelectLocalDefault,
  onSelectYtmTrack,
  onAddYtmToQueue,
  onAddYtmToPlaylist,
  onSelectRecentTrack,
}: YouTubeMusicSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<YtmSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [queuedFlash, setQueuedFlash] = useState<Record<string, boolean>>({});
  const [playlistFlash, setPlaylistFlash] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const runSearch = async (rawTerm: string) => {
    const term = rawTerm.trim();
    if (!term) return;

    setIsSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const directVideoId = extractYouTubeVideoId(term);
      if (directVideoId) {
        const res = await fetch(`/api/ytm/track?videoId=${encodeURIComponent(directVideoId)}`);
        const data = (await res.json()) as { track?: YtmSearchResult; error?: string };
        if (!res.ok || !data.track) {
          throw new Error(data.error || t.search.errorNotFound);
        }
        setResults([data.track]);
        return;
      }

      const res = await fetch(
        `/api/ytm/search?q=${encodeURIComponent(term)}&country=${encodeURIComponent(country)}&lang=${lang}`
      );
      const data = (await res.json()) as { results?: YtmSearchResult[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || t.search.errorSearch);
      }
      setResults(data.results || []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : t.search.errorGeneric);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const triggerQueueAdd = (item: YtmSearchResult) => {
    onAddYtmToQueue(item);
    setQueuedFlash((prev) => ({ ...prev, [item.videoId]: true }));
    window.setTimeout(() => {
      setQueuedFlash((prev) => ({ ...prev, [item.videoId]: false }));
    }, 1500);
  };

  const triggerPlaylistAdd = (item: YtmSearchResult) => {
    onAddYtmToPlaylist(item);
    setPlaylistFlash((prev) => ({ ...prev, [item.videoId]: true }));
    window.setTimeout(() => {
      setPlaylistFlash((prev) => ({ ...prev, [item.videoId]: false }));
    }, 1500);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-16 pb-8 backdrop-blur-sm sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label={t.search.dialogAria}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-[700px] flex-col overflow-hidden rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] shadow-2xl"
          >
            {/* Header + Search Input */}
            <div className="border-b border-[var(--p-border)] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
                  <Music2 className="h-3.5 w-3.5" />
                  <span>YouTube Music Catalog</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.search.closeAria}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--p-muted)]" />
                  <input
                    ref={inputRef}
                    id="ytm-search-input"
                    name="ytmSearch"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.search.placeholder}
                    className="h-11 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] pr-4 pl-10 text-[14px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/70 focus:border-[var(--brand-text)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !query.trim()}
                  className="inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--p-fg)] px-5 font-mono text-[12px] font-medium text-[var(--p-bg)] transition-opacity disabled:opacity-50"
                >
                  {isSearching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>{t.search.submit}</span>
                  )}
                </button>
              </form>

              {/* Quick Picks */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_PICKS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setQuery(chip);
                      void runSearch(chip);
                    }}
                    className="rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 py-1 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:border-[var(--p-fg)]/35 hover:text-[var(--p-fg)]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Results & Saved/Recent Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {searchError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13px] text-red-400">
                  {searchError}
                </div>
              )}

              {isSearching ? (
                <div className="flex flex-col items-center justify-center gap-3 py-12 font-mono text-[12px] text-[var(--p-muted)]">
                  <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-text)]" />
                  <span>{t.search.searching}</span>
                </div>
              ) : hasSearched ? (
                results.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
                      {t.search.resultsCount} ({results.length})
                    </p>
                    {results.map((item) => {
                      const isCurrent = activeTrackId === `yt-${item.videoId}`;
                      const isLoadingThis = isLoadingTrackId === item.videoId;
                      const isQueued = Boolean(queuedFlash[item.videoId]);
                      const isAddedPlaylist = Boolean(playlistFlash[item.videoId]);

                      return (
                        <div
                          key={item.videoId}
                          className={`group flex items-center gap-2.5 rounded-xl border p-2 transition-colors ${
                            isCurrent
                              ? 'border-[var(--brand-text)]/50 bg-[var(--p-surface)]'
                              : 'border-transparent hover:border-[var(--p-border)] hover:bg-[var(--p-card-deep)]'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={Boolean(isLoadingTrackId)}
                            onClick={() => onSelectYtmTrack(item)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--p-border)] bg-[var(--p-surface)]">
                              {item.thumbnail ? (
                                <img
                                  src={item.thumbnail}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center">
                                  <Disc3 className="h-5 w-5 text-[var(--p-muted)]" />
                                </div>
                              )}
                              <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                                {isLoadingThis ? (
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
                              <p className="truncate text-[12px] text-[var(--p-muted)]">
                                {item.artist}
                                {item.album ? ` · ${item.album}` : ''}
                                {item.durationText !== '—' ? ` · ${item.durationText}` : ''}
                              </p>
                            </div>
                          </button>

                          {/* Queue & Playlist Action Buttons */}
                          {isLoadingThis ? (
                            <span className="shrink-0 pr-2 font-mono text-[11px] text-[var(--brand-text)]">
                              {t.search.loading}
                            </span>
                          ) : (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => triggerQueueAdd(item)}
                                title={t.search.addToQueueTitle}
                                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-mono text-[10px] transition-colors ${
                                  isQueued
                                    ? 'border-[var(--brand-text)] bg-[var(--brand)]/15 text-[var(--brand-text)]'
                                    : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:border-[var(--p-fg)]/35 hover:text-[var(--p-fg)]'
                                }`}
                              >
                                {isQueued ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    <span>{t.search.queued}</span>
                                  </>
                                ) : (
                                  <>
                                    <ListPlus className="h-3 w-3" />
                                    <span className="hidden sm:inline">{t.search.next}</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => triggerPlaylistAdd(item)}
                                title={`${t.search.saveToPlaylistTitle} "${activePlaylistName}"`}
                                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-mono text-[10px] transition-colors ${
                                  isAddedPlaylist
                                    ? 'border-[var(--brand-text)] bg-[var(--brand)]/15 text-[var(--brand-text)]'
                                    : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:border-[var(--p-fg)]/35 hover:text-[var(--p-fg)]'
                                }`}
                              >
                                {isAddedPlaylist ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    <span>{t.search.saved}</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3 w-3" />
                                    <span className="hidden sm:inline">{t.search.playlist}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-10 text-center text-[13px] text-[var(--p-muted)]">
                    {t.search.noResultsPrefix} “{query}”. {t.search.noResultsSuffix}
                  </div>
                )
              ) : null}

              {/* Pinned Local Asset + Session Recents */}
              <div className={hasSearched ? 'mt-6 border-t border-[var(--p-border)] pt-5' : ''}>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
                  {t.search.pinnedHeading}
                </p>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={onSelectLocalDefault}
                    className={`flex w-full items-center gap-3.5 rounded-xl border p-2.5 text-left transition-colors ${
                      activeTrackId === defaultTrack.id
                        ? 'border-[var(--brand-text)]/50 bg-[var(--p-surface)]'
                        : 'border-transparent hover:border-[var(--p-border)] hover:bg-[var(--p-card-deep)]'
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--brand-text)]">
                      <Disc3 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-[var(--p-fg)]">
                        {defaultTrack.title}
                      </p>
                      <p className="truncate text-[12px] text-[var(--p-muted)]">
                        {defaultTrack.artist} · Offline MP3 Asset
                      </p>
                    </div>
                    <span className="rounded-full border border-[var(--p-border)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--brand-text)]">
                      LOCAL
                    </span>
                  </button>

                  {recentTracks
                    .filter((t) => t.id !== defaultTrack.id)
                    .map((recent) => (
                      <button
                        key={recent.id}
                        type="button"
                        onClick={() => onSelectRecentTrack(recent)}
                        className={`flex w-full items-center gap-3.5 rounded-xl border p-2.5 text-left transition-colors ${
                          activeTrackId === recent.id
                            ? 'border-[var(--brand-text)]/50 bg-[var(--p-surface)]'
                            : 'border-transparent hover:border-[var(--p-border)] hover:bg-[var(--p-card-deep)]'
                        }`}
                      >
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[var(--p-border)] bg-[var(--p-surface)]">
                          {recent.thumbnail ? (
                            <img
                              src={recent.thumbnail}
                              alt={recent.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Music2 className="h-4 w-4 text-[var(--p-muted)]" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium text-[var(--p-fg)]">
                            {recent.title}
                          </p>
                          <p className="truncate text-[12px] text-[var(--p-muted)]">
                            {recent.artist} ·{' '}
                            {recent.lyricsSource === 'ytm-native'
                              ? 'YTM Lyrics'
                              : recent.lyricsSynced
                                ? 'Synced LRC'
                                : 'Lyrics'}
                          </p>
                        </div>
                        <span className="rounded-full border border-[var(--p-border)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--p-muted)]">
                          YTM
                        </span>
                      </button>
                    ))}
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 py-2.5 font-mono text-[11px] text-[var(--p-muted)]">
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--brand-text)]" />
                  <span>
                    {t.search.tipsPrefix} <span className="text-[var(--p-fg)]">+ {t.search.next}</span>{' '}
                    {t.search.tipsMid}{' '}
                    <span className="text-[var(--p-fg)]">+ {t.search.playlist}</span>{' '}
                    {t.search.tipsSuffix}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
