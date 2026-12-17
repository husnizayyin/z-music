import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Disc3,
  Globe,
  ListMusic,
  ListPlus,
  Loader2,
  Lock,
  Play,
  Plus,
  Radio,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ActiveTrack, Playlist, PlaylistItem, PlaylistVisibility } from '../types/music';
import type { TranslationDict } from '../i18n/translations';

interface PlaylistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  t: TranslationDict;
  isAuthenticated: boolean;
  onRequireAuth: (reason?: string) => void;
  activeTrack: ActiveTrack | null;
  isPlaying: boolean;
  loadingItemId: string | null;
  autoNext: boolean;
  onToggleAutoNext: () => void;
  queue: PlaylistItem[];
  playlists: Playlist[];
  activePlaylistId: string;
  onSelectPlaylistId: (id: string) => void;
  onCreatePlaylist: (name: string, visibility: PlaylistVisibility) => void;
  onTogglePlaylistVisibility: (playlist: Playlist) => void;
  onDeletePlaylist: (id: string) => void;
  onPlayItem: (item: PlaylistItem) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onAddToQueue: (item: PlaylistItem) => void;
  onRemoveFromQueue: (index: number) => void;
  onMoveQueueItem: (index: number, direction: -1 | 1) => void;
  onClearQueue: () => void;
  onRemoveFromPlaylist: (playlistId: string, itemId: string) => void;
  onOpenSearch: () => void;
}

export function PlaylistDrawer({
  isOpen,
  onClose,
  t,
  isAuthenticated,
  onRequireAuth,
  activeTrack,
  isPlaying,
  loadingItemId,
  autoNext,
  onToggleAutoNext,
  queue,
  playlists,
  activePlaylistId,
  onSelectPlaylistId,
  onCreatePlaylist,
  onTogglePlaylistVisibility,
  onDeletePlaylist,
  onPlayItem,
  onPlayPlaylist,
  onAddToQueue,
  onRemoveFromQueue,
  onMoveQueueItem,
  onClearQueue,
  onRemoveFromPlaylist,
  onOpenSearch,
}: PlaylistDrawerProps) {
  const [tab, setTab] = useState<'queue' | 'playlists'>('queue');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistVisibility, setNewPlaylistVisibility] =
    useState<PlaylistVisibility>('public');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const selectedPlaylist =
    playlists.find((p) => p.id === activePlaylistId) ?? playlists[0];

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, newPlaylistVisibility);
    setNewPlaylistName('');
    setNewPlaylistVisibility('public');
    setShowCreateForm(false);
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
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t.drawer.dialogAria}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[440px] flex-col border-l border-[var(--p-border)] bg-[var(--p-bg)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--p-border)] px-5 py-4">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
                <ListMusic className="h-4 w-4" />
                <span>{t.drawer.title}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.drawer.closeAria}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="grid grid-cols-2 gap-1 border-b border-[var(--p-border)] p-3">
              <button
                type="button"
                onClick={() => setTab('queue')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2 font-mono text-[11px] transition-colors ${
                  tab === 'queue'
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <span>{t.drawer.tabQueue}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    tab === 'queue'
                      ? 'bg-[var(--p-bg)]/20 text-[var(--p-bg)]'
                      : 'bg-[var(--p-surface)] text-[var(--p-fg)]'
                  }`}
                >
                  {queue.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('playlists')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2 font-mono text-[11px] transition-colors ${
                  tab === 'playlists'
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <span>{t.drawer.tabPlaylists}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    tab === 'playlists'
                      ? 'bg-[var(--p-bg)]/20 text-[var(--p-bg)]'
                      : 'bg-[var(--p-surface)] text-[var(--p-fg)]'
                  }`}
                >
                  {playlists.length}
                </span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4">
              {!isAuthenticated ? (
                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--p-border)] bg-[var(--p-card)]/60 p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--brand-text)]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-[16px] font-semibold text-[var(--p-fg)]">
                    Account required
                  </h3>
                  <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-[var(--p-muted)]">
                    {t.auth.gateNotice}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequireAuth(t.auth.gateNotice);
                    }}
                    className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-[var(--p-fg)] px-5 font-mono text-[11px] font-medium text-[var(--p-bg)]"
                  >
                    {t.auth.signInTab} / {t.auth.registerTab}
                  </button>
                </div>
              ) : tab === 'queue' ? (
                <div className="space-y-5">
                  {/* Now Playing */}
                  <div>
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
                      {t.drawer.nowPlaying}
                    </p>
                    {activeTrack ? (
                      <div className="flex items-center gap-3 rounded-xl border border-[var(--brand-text)]/40 bg-[var(--p-card)] p-3">
                        {activeTrack.thumbnail ? (
                          <img
                            src={activeTrack.thumbnail}
                            alt={activeTrack.title}
                            className="h-11 w-11 shrink-0 rounded-lg border border-[var(--p-border)] object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--brand-text)]">
                            <Disc3 className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-[var(--p-fg)]">
                            {activeTrack.title}
                          </p>
                          <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                            {activeTrack.artist}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-[var(--brand-text)]">
                          {isPlaying ? t.drawer.playing : t.drawer.paused}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-card)]/60 p-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-muted)]">
                          <Disc3 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[var(--p-fg)]">
                            {t.drawer.idleTrackTitle}
                          </p>
                          <p className="truncate font-mono text-[10.5px] text-[var(--p-muted)]">
                            {t.drawer.idleTrackSubtitle}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Auto Next Toggle Card */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-card)] p-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--p-fg)]">
                        <Radio className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                        <span>{t.hero.autoNext}</span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-[1.4] text-[var(--p-muted)]">
                        {t.hero.autoNextDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoNext}
                      onClick={onToggleAutoNext}
                      className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                        autoNext
                          ? 'border-[var(--brand-text)] bg-[var(--brand)]/25 justify-end'
                          : 'border-[var(--p-border)] bg-[var(--p-card-deep)] justify-start'
                      }`}
                    >
                      <span
                        className={`h-5 w-5 rounded-full transition-colors ${
                          autoNext ? 'bg-[var(--brand-text)]' : 'bg-[var(--p-muted)]/50'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Next to Play Queue */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
                        {t.drawer.nextToPlay} ({queue.length})
                      </p>
                      {queue.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearQueue}
                          className="font-mono text-[10px] text-[var(--p-muted)] transition-colors hover:text-red-400"
                        >
                          {t.drawer.clear}
                        </button>
                      )}
                    </div>

                    {queue.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-card)]/50 p-6 text-center">
                        <p className="text-[13px] text-[var(--p-muted)]">
                          {t.drawer.emptyQueue}
                        </p>
                        {autoNext && (
                          <p className="mt-1.5 font-mono text-[11px] text-[var(--brand-text)]">
                            {t.drawer.emptyQueueAutoNext}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSearch();
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-4 py-1.5 font-mono text-[11px] text-[var(--p-fg)] hover:border-[var(--brand-text)]/50"
                        >
                          <Search className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                          <span>{t.drawer.addFromYtm}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {queue.map((item, idx) => {
                          const isLoading = loadingItemId === item.id;
                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              className="group flex items-center gap-2.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-card)] p-2.5 transition-colors hover:border-[var(--p-fg)]/25"
                            >
                              <button
                                type="button"
                                disabled={Boolean(loadingItemId)}
                                onClick={() => onPlayItem(item)}
                                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                              >
                                <span className="w-4 shrink-0 font-mono text-[10px] text-[var(--p-muted)]">
                                  {idx + 1}
                                </span>
                                {item.thumbnail ? (
                                  <img
                                    src={item.thumbnail}
                                    alt={item.title}
                                    className="h-10 w-10 shrink-0 rounded-lg border border-[var(--p-border)] object-cover"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--brand-text)]">
                                    <Disc3 className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[13.5px] font-medium text-[var(--p-fg)]">
                                    {item.title}
                                  </p>
                                  <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                                    {item.artist} · {item.durationText}
                                  </p>
                                </div>
                              </button>

                              {isLoading ? (
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--brand-text)]" />
                              ) : (
                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => onMoveQueueItem(idx, -1)}
                                    aria-label={t.drawer.moveUpAria}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-[var(--p-surface)] hover:text-[var(--p-fg)] disabled:opacity-25"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === queue.length - 1}
                                    onClick={() => onMoveQueueItem(idx, 1)}
                                    aria-label={t.drawer.moveDownAria}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-[var(--p-surface)] hover:text-[var(--p-fg)] disabled:opacity-25"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveFromQueue(idx)}
                                    aria-label={t.drawer.removeQueueAria}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-red-500/15 hover:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Playlist Selector Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {playlists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => onSelectPlaylistId(pl.id)}
                        className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                          selectedPlaylist?.id === pl.id
                            ? 'border-[var(--brand-text)]/60 bg-[var(--p-fg)] text-[var(--p-bg)]'
                            : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                        }`}
                      >
                        {pl.name} ({pl.items.length})
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowCreateForm((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--p-border)] px-3 py-1 font-mono text-[11px] text-[var(--brand-text)] hover:border-[var(--brand-text)]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{t.drawer.newPlaylist}</span>
                    </button>
                  </div>

                  {/* Create Playlist Form */}
                  {showCreateForm && (
                    <form
                      onSubmit={handleCreateSubmit}
                      className="space-y-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-card)] p-3"
                    >
                      <input
                        id="new-playlist-name"
                        name="newPlaylistName"
                        type="text"
                        value={newPlaylistName}
                        onChange={(e) => setNewPlaylistName(e.target.value)}
                        placeholder={t.drawer.newPlaylistPlaceholder}
                        className="h-9 w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] p-0.5">
                          <button
                            type="button"
                            onClick={() => setNewPlaylistVisibility('public')}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[10.5px] ${
                              newPlaylistVisibility === 'public'
                                ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                                : 'text-[var(--p-muted)]'
                            }`}
                          >
                            <Globe className="h-3 w-3" />
                            <span>{t.auth.publicLabel}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewPlaylistVisibility('private')}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[10.5px] ${
                              newPlaylistVisibility === 'private'
                                ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                                : 'text-[var(--p-muted)]'
                            }`}
                          >
                            <Lock className="h-3 w-3" />
                            <span>{t.auth.privateLabel}</span>
                          </button>
                        </div>
                        <button
                          type="submit"
                          className="h-8 rounded-lg bg-[var(--p-fg)] px-3.5 font-mono text-[11px] font-medium text-[var(--p-bg)]"
                        >
                          {t.drawer.save}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Selected Playlist Header + Play All */}
                  {selectedPlaylist && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-card)] p-3.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="truncate text-[15px] font-semibold text-[var(--p-fg)]">
                              {selectedPlaylist.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => onTogglePlaylistVisibility(selectedPlaylist)}
                              title="Toggle Public / Private"
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                                selectedPlaylist.visibility !== 'private'
                                  ? 'bg-[var(--brand)]/15 text-[var(--brand-text)]'
                                  : 'bg-[var(--p-surface)] text-[var(--p-muted)]'
                              }`}
                            >
                              {selectedPlaylist.visibility !== 'private' ? (
                                <Globe className="h-2.5 w-2.5" />
                              ) : (
                                <Lock className="h-2.5 w-2.5" />
                              )}
                              <span>
                                {selectedPlaylist.visibility !== 'private'
                                  ? t.auth.publicLabel
                                  : t.auth.privateLabel}
                              </span>
                            </button>
                          </div>
                          <p className="font-mono text-[11px] text-[var(--p-muted)]">
                            {selectedPlaylist.items.length} {t.drawer.tracks}
                            {selectedPlaylist.description
                              ? ` · ${selectedPlaylist.description}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {selectedPlaylist.items.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onPlayPlaylist(selectedPlaylist)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-3.5 font-mono text-[11px] font-medium text-[var(--p-bg)]"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>{t.drawer.playAll}</span>
                            </button>
                          )}
                          {!selectedPlaylist.isSystem && (
                            <button
                              type="button"
                              onClick={() => onDeletePlaylist(selectedPlaylist.id)}
                              aria-label={t.drawer.deletePlaylistAria}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--p-border)] text-[var(--p-muted)] hover:border-red-400/40 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedPlaylist.items.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--p-border)] p-6 text-center text-[13px] text-[var(--p-muted)]">
                          {t.drawer.emptyPlaylistPrefix}{' '}
                          <span className="font-mono text-[var(--p-fg)]">+ {t.search.playlist}</span>{' '}
                          {t.drawer.emptyPlaylistSuffix}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {selectedPlaylist.items.map((item) => {
                            const isCurrent = activeTrack?.id === item.id;
                            const isLoading = loadingItemId === item.id;
                            return (
                              <div
                                key={item.id}
                                className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-colors ${
                                  isCurrent
                                    ? 'border-[var(--brand-text)]/50 bg-[var(--p-surface)]'
                                    : 'border-[var(--p-border)] bg-[var(--p-card)] hover:border-[var(--p-fg)]/25'
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={Boolean(loadingItemId)}
                                  onClick={() => onPlayItem(item)}
                                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                                >
                                  {item.thumbnail ? (
                                    <img
                                      src={item.thumbnail}
                                      alt={item.title}
                                      className="h-10 w-10 shrink-0 rounded-lg border border-[var(--p-border)] object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--brand-text)]">
                                      <Disc3 className="h-4 w-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[13.5px] font-medium text-[var(--p-fg)]">
                                      {item.title}
                                    </p>
                                    <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                                      {item.artist} · {item.durationText}
                                    </p>
                                  </div>
                                </button>

                                {isLoading ? (
                                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--brand-text)]" />
                                ) : (
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onAddToQueue(item)}
                                      title={t.search.addToQueueTitle}
                                      aria-label={`${t.search.addToQueueTitle}: ${item.title}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--p-border)] text-[var(--p-muted)] hover:border-[var(--brand-text)]/50 hover:text-[var(--brand-text)]"
                                    >
                                      <ListPlus className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRemoveFromPlaylist(selectedPlaylist.id, item.id)
                                      }
                                      title={t.drawer.removeFromPlaylist}
                                      aria-label={`${t.drawer.removeFromPlaylist}: ${item.title}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-red-500/15 hover:text-red-400"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer CTA */}
            <div className="border-t border-[var(--p-border)] p-3.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSearch();
                }}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-card)] font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/50"
              >
                <Search className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                <span>{t.drawer.footerCta}</span>
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
