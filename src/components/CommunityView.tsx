import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Disc3,
  Globe,
  Loader2,
  Play,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { cmsApi } from '../lib/cmsApi';
import type { ActivityEvent, AuthUser, PublicUserSummary } from '../types/auth';
import type { PlaylistItem } from '../types/music';

interface CommunityViewProps {
  currentUser: AuthUser | null;
  onRequireAuth: (reason?: string) => void;
  onSelectUsername: (username: string) => void;
  onBackToStage: () => void;
  onPlayItem: (item: PlaylistItem) => void;
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'Z'
  );
}

export function CommunityView({
  currentUser,
  onRequireAuth,
  onSelectUsername,
  onBackToStage,
  onPlayItem,
}: CommunityViewProps) {
  const [feedScope, setFeedScope] = useState<'following' | 'global'>(
    currentUser ? 'following' : 'global'
  );
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [emptyFollowing, setEmptyFollowing] = useState(false);

  const [users, setUsers] = useState<PublicUserSummary[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    setFeedLoading(true);
    try {
      const res = await cmsApi.getFeed(feedScope);
      setActivities(res.activities || []);
      setEmptyFollowing(Boolean(res.emptyFollowing));
    } catch {
      setActivities([]);
    } finally {
      setFeedLoading(false);
    }
  }, [feedScope]);

  const loadUsers = useCallback(async (q: string) => {
    setUsersLoading(true);
    try {
      const res = await cmsApi.listUsers(q);
      setUsers(res.users || []);
    } catch {
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers(searchQuery);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery, loadUsers]);

  const handleToggleFollow = async (target: PublicUserSummary) => {
    if (!currentUser) {
      onRequireAuth('Sign in to follow listeners and track their playlist updates.');
      return;
    }
    setBusyFollowId(String(target.id));
    try {
      if (target.isFollowing) {
        await cmsApi.unfollowUser(target.id);
      } else {
        await cmsApi.followUser(target.id);
      }
      await Promise.all([loadUsers(searchQuery), loadFeed()]);
    } finally {
      setBusyFollowId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-5 pb-28 pt-28 sm:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToStage}
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)] hover:text-[var(--p-fg)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Z Music / Community</span>
          </button>
          <h1 className="text-[28px] font-semibold tracking-tight text-[var(--p-fg)] sm:text-[34px]">
            Listeners & Playlist Activity
          </h1>
          <p className="mt-1 max-w-xl text-[14px] text-[var(--p-muted)]">
            Follow listeners to see when they publish or update public playlists.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadFeed();
            void loadUsers(searchQuery);
          }}
          className="inline-flex h-9 items-center gap-2 self-start rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-4 font-mono text-[11px] text-[var(--p-fg)] hover:border-[var(--brand-text)]/50"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[var(--brand-text)]" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Activity Feed */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
              <Activity className="h-4 w-4" />
              <span>Activity Feed</span>
            </div>

            <div className="inline-flex rounded-full border border-[var(--p-border)] bg-[var(--p-card)] p-0.5">
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireAuth('Sign in to view updates from people you follow.');
                    return;
                  }
                  setFeedScope('following');
                }}
                className={`rounded-full px-3 py-1 font-mono text-[10.5px] transition-colors ${
                  feedScope === 'following'
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                Following
              </button>
              <button
                type="button"
                onClick={() => setFeedScope('global')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[10.5px] transition-colors ${
                  feedScope === 'global'
                    ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                    : 'text-[var(--p-muted)] hover:text-[var(--p-fg)]'
                }`}
              >
                <Globe className="h-3 w-3" />
                <span>Everyone</span>
              </button>
            </div>
          </div>

          {feedLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-10 font-mono text-[12px] text-[var(--p-muted)]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--brand-text)]" />
              Loading activity…
            </div>
          ) : activities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--p-border)] bg-[var(--p-card)]/60 p-8 text-center">
              <p className="text-[14px] text-[var(--p-muted)]">
                {emptyFollowing
                  ? 'You are not following anyone yet. Follow a listener on the right to see their playlist updates here.'
                  : 'No public playlist activity yet.'}
              </p>
              {feedScope === 'following' && (
                <button
                  type="button"
                  onClick={() => setFeedScope('global')}
                  className="mt-3 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-4 py-1.5 font-mono text-[11px] text-[var(--p-fg)]"
                >
                  Browse everyone
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {activities.map((act) => {
                const firstTrack = act.playlistTracks?.[0];
                return (
                  <div
                    key={act.id}
                    className="rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-4 transition-colors hover:border-[var(--p-fg)]/20"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {act.actor && (
                          <button
                            type="button"
                            onClick={() => onSelectUsername(act.actor!.username)}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] font-mono text-[12px] font-semibold text-[var(--brand-text)]"
                          >
                            {getInitials(act.actor.fullName)}
                          </button>
                        )}
                        <div className="min-w-0">
                          <p className="text-[13.5px] leading-snug text-[var(--p-fg)]">
                            {act.actor && (
                              <button
                                type="button"
                                onClick={() => onSelectUsername(act.actor!.username)}
                                className="font-semibold hover:underline"
                              >
                                @{act.actor.username}
                              </button>
                            )}{' '}
                            {act.type === 'playlist_created' && (
                              <>
                                published playlist{' '}
                                <span className="font-medium text-[var(--brand-text)]">
                                  {act.playlistTitle}
                                </span>
                              </>
                            )}
                            {act.type === 'track_added' && (
                              <>
                                added{' '}
                                <span className="font-medium">{act.trackTitle}</span>
                                {act.trackArtist ? ` — ${act.trackArtist}` : ''} to{' '}
                                <span className="font-medium text-[var(--brand-text)]">
                                  {act.playlistTitle}
                                </span>
                              </>
                            )}
                            {act.type === 'playlist_updated' && (
                              <>
                                updated{' '}
                                <span className="font-medium text-[var(--brand-text)]">
                                  {act.playlistTitle}
                                </span>
                              </>
                            )}
                            {act.type === 'user_followed' && act.targetUser && (
                              <>
                                followed{' '}
                                <button
                                  type="button"
                                  onClick={() => onSelectUsername(act.targetUser!.username)}
                                  className="font-medium text-[var(--brand-text)] hover:underline"
                                >
                                  @{act.targetUser.username}
                                </button>
                              </>
                            )}
                          </p>
                          <p className="mt-1 font-mono text-[10.5px] text-[var(--p-muted)]">
                            {new Date(act.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {(act.trackVideoId || firstTrack) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (act.trackVideoId) {
                              onPlayItem({
                                id: `yt-${act.trackVideoId}`,
                                source: 'youtube',
                                videoId: act.trackVideoId,
                                title: act.trackTitle || 'Track',
                                artist: act.trackArtist || '',
                                durationSec: 200,
                                durationText: '3:20',
                                thumbnail: act.trackThumbnail || '',
                              });
                            } else if (firstTrack) {
                              onPlayItem(firstTrack);
                            }
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-3 font-mono text-[10.5px] font-medium text-[var(--p-bg)]"
                        >
                          <Play className="h-3 w-3" />
                          <span>Play</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Listeners Directory */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
            <Users className="h-4 w-4" />
            <span>Listeners ({users.length})</span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--p-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search listeners by @username or name..."
              className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card)] pl-10 pr-3.5 text-[13px] text-[var(--p-fg)] placeholder:text-[var(--p-muted)]/60 focus:border-[var(--brand-text)] focus:outline-none"
            />
          </div>

          {usersLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-8 font-mono text-[12px] text-[var(--p-muted)]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--brand-text)]" />
              Loading listeners…
            </div>
          ) : (
            <div className="space-y-2.5">
              {users.map((u) => {
                const isBusy = busyFollowId === String(u.id);
                return (
                  <div
                    key={String(u.id)}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectUsername(u.username)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.fullName}
                          className="h-11 w-11 shrink-0 rounded-xl border border-[var(--p-border)] object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] font-mono text-[12px] font-semibold text-[var(--brand-text)]">
                          {getInitials(u.fullName)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-[var(--p-fg)]">
                          {u.fullName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                          @{u.username} · {u.publicPlaylistCount} playlists · {u.followerCount}{' '}
                          followers
                        </p>
                      </div>
                    </button>

                    {u.isOwnProfile ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--p-border)] px-2.5 py-1 font-mono text-[10px] text-[var(--p-muted)]">
                        <Disc3 className="h-3 w-3 text-[var(--brand-text)]" />
                        You
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleFollow(u)}
                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 font-mono text-[10.5px] transition-colors ${
                          u.isFollowing
                            ? 'border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-fg)] hover:border-red-400/50 hover:text-red-400'
                            : 'bg-[var(--p-fg)] text-[var(--p-bg)] hover:opacity-90'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : u.isFollowing ? (
                          <UserCheck className="h-3 w-3 text-[var(--brand-text)]" />
                        ) : (
                          <UserPlus className="h-3 w-3" />
                        )}
                        <span>{u.isFollowing ? 'Following' : 'Follow'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
