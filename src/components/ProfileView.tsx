import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  Disc3,
  Edit3,
  Globe,
  ListMusic,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  Play,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { cmsApi } from '../lib/cmsApi';
import type { AuthUser, UserProfileResponse } from '../types/auth';
import type { Playlist, PlaylistItem, PlaylistVisibility } from '../types/music';

interface ProfileViewProps {
  username: string;
  currentUser: AuthUser | null;
  onUserUpdated: (user: AuthUser) => void;
  onSignOut: () => Promise<void>;
  onRequireAuth: (reason?: string) => void;
  onSelectUsername: (username: string) => void;
  onBackToStage: () => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onPlayItem: (item: PlaylistItem) => void;
  onPlaylistsChanged: () => void;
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

function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function ProfileView({
  username,
  currentUser,
  onUserUpdated,
  onSignOut,
  onRequireAuth,
  onSelectUsername,
  onBackToStage,
  onPlayPlaylist,
  onPlayItem,
  onPlaylistsChanged,
}: ProfileViewProps) {
  const [data, setData] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'playlists' | 'activity' | 'followers' | 'following'>(
    'playlists'
  );

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editConfirmPassword, setEditConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Create playlist state
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [newPlTitle, setNewPlTitle] = useState('');
  const [newPlDesc, setNewPlDesc] = useState('');
  const [newPlVisibility, setNewPlVisibility] = useState<PlaylistVisibility>('public');
  const [creatingPl, setCreatingPl] = useState(false);

  // Expanded playlist tracks
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(null);
  const [followLoading, setFollowLoading] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await cmsApi.getUserProfile(username);
      setData(res);
      setEditFullName(res.profile.fullName || '');
      setEditUsername(res.profile.username || '');
      setEditPhone(res.profile.phone || '');
      setEditBio(res.profile.bio || '');
      setEditAvatarUrl(res.profile.avatarUrl || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    setError(null);
    if (editPassword && editPassword !== editConfirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await cmsApi.updateProfile({
        fullName: editFullName,
        username: editUsername,
        phone: editPhone,
        bio: editBio,
        avatarUrl: editAvatarUrl,
        ...(editPassword
          ? { password: editPassword, confirmPassword: editConfirmPassword }
          : {}),
      });
      onUserUpdated(res.user);
      setIsEditing(false);
      setEditPassword('');
      setEditConfirmPassword('');
      setProfileNotice('Profile updated.');
      if (res.user.username !== username) {
        onSelectUsername(res.user.username);
      } else {
        await loadProfile();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!data) return;
    if (!currentUser) {
      onRequireAuth('Sign in to follow listeners and see their playlist updates.');
      return;
    }
    setFollowLoading(true);
    try {
      if (data.profile.isFollowing) {
        await cmsApi.unfollowUser(data.profile.id);
      } else {
        await cmsApi.followUser(data.profile.id);
      }
      await loadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update follow status.');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlTitle.trim()) return;
    setCreatingPl(true);
    setError(null);
    try {
      await cmsApi.createPlaylist({
        name: newPlTitle.trim(),
        description: newPlDesc.trim(),
        visibility: newPlVisibility,
      });
      setNewPlTitle('');
      setNewPlDesc('');
      setNewPlVisibility('public');
      setShowNewPlaylist(false);
      await loadProfile();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create playlist.');
    } finally {
      setCreatingPl(false);
    }
  };

  const handleToggleVisibility = async (playlist: Playlist) => {
    const next: PlaylistVisibility = playlist.visibility === 'public' ? 'private' : 'public';
    try {
      await cmsApi.updatePlaylist(playlist.id, { visibility: next });
      await loadProfile();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update playlist visibility.');
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    try {
      await cmsApi.deletePlaylist(playlistId);
      await loadProfile();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete playlist.');
    }
  };

  const handleRemoveTrack = async (playlist: Playlist, trackId: string) => {
    const nextItems = playlist.items.filter((i) => i.id !== trackId);
    try {
      await cmsApi.updatePlaylist(playlist.id, { items: nextItems });
      await loadProfile();
      onPlaylistsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove track.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center px-6 pt-28">
        <div className="flex items-center gap-2.5 font-mono text-[12px] text-[var(--p-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-text)]" />
          <span>Loading profile…</span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-5xl px-6 pt-28">
        <div className="rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-8 text-center">
          <p className="text-[15px] text-[var(--p-fg)]">{error || 'Profile not found.'}</p>
          <button
            type="button"
            onClick={onBackToStage}
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--p-border)] px-4 py-2 font-mono text-[11px] text-[var(--p-fg)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Stage</span>
          </button>
        </div>
      </div>
    );
  }

  const { profile, playlists, followers, following, activities } = data;

  return (
    <section className="mx-auto max-w-5xl px-5 pb-28 pt-28 sm:px-8">
      {/* Top breadcrumb */}
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToStage}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)] transition-colors hover:text-[var(--p-fg)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Z Music / Profile</span>
        </button>

        {profile.isOwnProfile && (
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-3.5 py-1.5 font-mono text-[11px] text-[var(--p-muted)] transition-colors hover:border-red-500/40 hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        )}
      </div>

      {/* Feedback banners */}
      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13px] text-red-500 dark:text-red-400">
          {error}
        </div>
      )}
      {profileNotice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--brand-text)]/40 bg-[var(--brand)]/10 px-4 py-3 font-mono text-[11.5px] text-[var(--brand-text)]">
          <Check className="h-4 w-4" />
          <span>{profileNotice}</span>
        </div>
      )}

      {/* Profile Header Card */}
      <div className="rounded-3xl border border-[var(--p-border)] bg-[var(--p-card)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-5">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="h-20 w-20 shrink-0 rounded-2xl border border-[var(--p-border)] object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[var(--p-border)] bg-[var(--p-card-deep)] font-mono text-[22px] font-semibold text-[var(--brand-text)]">
                {getInitials(profile.fullName)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-semibold tracking-tight text-[var(--p-fg)] sm:text-[28px]">
                  {profile.fullName}
                </h1>
                {profile.role?.name && (
                  <span className="rounded-full border border-[var(--brand-text)]/40 bg-[var(--brand)]/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--brand-text)]">
                    {profile.role.name}
                  </span>
                )}
              </div>

              <p className="mt-0.5 font-mono text-[12px] text-[var(--p-muted)]">
                @{profile.username}
                {profile.createdAt ? ` · Joined ${formatDate(profile.createdAt)}` : ''}
              </p>

              {profile.bio && (
                <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-[var(--p-fg)]/85">
                  {profile.bio}
                </p>
              )}

              {/* Private info shown only to owner or admin */}
              {(profile.email || profile.phone) && (
                <div className="mt-3 flex flex-wrap items-center gap-4 font-mono text-[11px] text-[var(--p-muted)]">
                  {profile.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                      {profile.email}
                    </span>
                  )}
                  {profile.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                      {profile.phone}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Primary profile actions */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {profile.isOwnProfile ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-4 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/60"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                  <span>{isEditing ? 'Close editor' : 'Edit profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewPlaylist((v) => !v)}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)] transition-opacity hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New playlist</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={followLoading}
                onClick={() => void handleToggleFollow()}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-5 font-mono text-[11px] font-medium transition-colors ${
                  profile.isFollowing
                    ? 'border border-[var(--p-border)] bg-[var(--p-card-deep)] text-[var(--p-fg)] hover:border-red-400/50 hover:text-red-400'
                    : 'bg-[var(--p-fg)] text-[var(--p-bg)] hover:opacity-90'
                }`}
              >
                {followLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : profile.isFollowing ? (
                  <UserCheck className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                <span>{profile.isFollowing ? 'Following' : 'Follow'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Stats Strip */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[var(--p-border)] pt-5">
          <div className="rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
              Playlists
            </p>
            <p className="mt-1 font-mono text-[18px] font-medium tabular-nums text-[var(--p-fg)]">
              {playlists.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('followers')}
            className="rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-4 py-3 text-left transition-colors hover:border-[var(--brand-text)]/40"
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
              Followers
            </p>
            <p className="mt-1 font-mono text-[18px] font-medium tabular-nums text-[var(--p-fg)]">
              {profile.followerCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('following')}
            className="rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-4 py-3 text-left transition-colors hover:border-[var(--brand-text)]/40"
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
              Following
            </p>
            <p className="mt-1 font-mono text-[18px] font-medium tabular-nums text-[var(--p-fg)]">
              {profile.followingCount}
            </p>
          </button>
        </div>

        {/* Inline Edit Profile Form */}
        {isEditing && profile.isOwnProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-6 space-y-4 border-t border-[var(--p-border)] pt-6"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
              Edit Profile Details
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                  Avatar URL (optional)
                </label>
                <input
                  type="url"
                  value={editAvatarUrl}
                  onChange={(e) => setEditAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                Bio
              </label>
              <textarea
                rows={2}
                maxLength={280}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Write a short note about what you listen to..."
                className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] p-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                  New Password (leave blank to keep)
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={editConfirmPassword}
                  onChange={(e) => setEditConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="h-10 rounded-full border border-[var(--p-border)] px-4 font-mono text-[11px] text-[var(--p-muted)] hover:text-[var(--p-fg)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--p-fg)] px-5 font-mono text-[11px] font-medium text-[var(--p-bg)] disabled:opacity-50"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save profile</span>
              </button>
            </div>
          </form>
        )}

        {/* Inline Create Playlist Form */}
        {showNewPlaylist && profile.isOwnProfile && (
          <form
            onSubmit={handleCreatePlaylist}
            className="mt-6 space-y-3 border-t border-[var(--p-border)] pt-6"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
              Create Playlist
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newPlTitle}
                onChange={(e) => setNewPlTitle(e.target.value)}
                placeholder="Playlist title"
                className="h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] p-1">
                <button
                  type="button"
                  onClick={() => setNewPlVisibility('public')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-mono text-[11px] transition-colors ${
                    newPlVisibility === 'public'
                      ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                      : 'text-[var(--p-muted)]'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Public</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewPlVisibility('private')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-mono text-[11px] transition-colors ${
                    newPlVisibility === 'private'
                      ? 'bg-[var(--p-fg)] text-[var(--p-bg)]'
                      : 'text-[var(--p-muted)]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Private</span>
                </button>
              </div>
            </div>
            <input
              type="text"
              value={newPlDesc}
              onChange={(e) => setNewPlDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewPlaylist(false)}
                className="h-9 rounded-full border border-[var(--p-border)] px-4 font-mono text-[11px] text-[var(--p-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPl}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)]"
              >
                {creatingPl && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Create playlist</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Section Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-[var(--p-border)] pb-3">
        {(
          [
            { key: 'playlists', label: `Playlists (${playlists.length})`, icon: ListMusic },
            { key: 'activity', label: `Activity (${activities.length})`, icon: Activity },
            { key: 'followers', label: `Followers (${followers.length})`, icon: Users },
            { key: 'following', label: `Following (${following.length})`, icon: UserCheck },
          ] as const
        ).map((tabItem) => {
          const Icon = tabItem.icon;
          const active = activeTab === tabItem.key;
          return (
            <button
              key={tabItem.key}
              type="button"
              onClick={() => setActiveTab(tabItem.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-colors ${
                active
                  ? 'border-[var(--brand-text)]/50 bg-[var(--p-fg)] text-[var(--p-bg)]'
                  : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tabItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'playlists' && (
          <div className="space-y-3">
            {playlists.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--p-border)] bg-[var(--p-card)]/60 p-8 text-center text-[13.5px] text-[var(--p-muted)]">
                {profile.isOwnProfile
                  ? 'No playlists yet. Click "New playlist" above to start collecting tracks.'
                  : 'No public playlists yet.'}
              </div>
            ) : (
              playlists.map((pl) => {
                const isExpanded = expandedPlaylistId === pl.id;
                const isPublic = pl.visibility !== 'private';
                return (
                  <div
                    key={pl.id}
                    className="rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() => setExpandedPlaylistId(isExpanded ? null : pl.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[16px] font-semibold text-[var(--p-fg)]">
                            {pl.name}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                              isPublic
                                ? 'bg-[var(--brand)]/15 text-[var(--brand-text)]'
                                : 'bg-[var(--p-surface)] text-[var(--p-muted)]'
                            }`}
                          >
                            {isPublic ? (
                              <Globe className="h-3 w-3" />
                            ) : (
                              <Lock className="h-3 w-3" />
                            )}
                            <span>{isPublic ? 'Public' : 'Private'}</span>
                          </span>
                        </div>
                        {pl.description && (
                          <p className="mt-1 text-[13px] text-[var(--p-muted)]">{pl.description}</p>
                        )}
                        <p className="mt-1 font-mono text-[11px] text-[var(--p-muted)]">
                          {pl.items.length} tracks
                        </p>
                      </button>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {pl.items.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onPlayPlaylist(pl)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)]"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Play</span>
                          </button>
                        )}
                        {profile.isOwnProfile && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleToggleVisibility(pl)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 font-mono text-[11px] text-[var(--p-fg)] hover:border-[var(--brand-text)]/50"
                            >
                              {isPublic ? (
                                <Lock className="h-3.5 w-3.5 text-[var(--p-muted)]" />
                              ) : (
                                <Globe className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                              )}
                              <span>{isPublic ? 'Make private' : 'Make public'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeletePlaylist(pl.id)}
                              aria-label={`Delete ${pl.name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--p-border)] text-[var(--p-muted)] hover:border-red-400/50 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 space-y-1.5 border-t border-[var(--p-border)] pt-4">
                        {pl.items.length === 0 ? (
                          <p className="text-[12.5px] text-[var(--p-muted)]">
                            No tracks saved in this playlist yet.
                          </p>
                        ) : (
                          pl.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] p-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => onPlayItem(item)}
                                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                              >
                                {item.thumbnail ? (
                                  <img
                                    src={item.thumbnail}
                                    alt={item.title}
                                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                                  />
                                ) : (
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--p-surface)] text-[var(--brand-text)]">
                                    <Disc3 className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate text-[13.5px] font-medium text-[var(--p-fg)]">
                                    {item.title}
                                  </p>
                                  <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                                    {item.artist} · {item.durationText}
                                  </p>
                                </div>
                              </button>
                              {profile.isOwnProfile && (
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveTrack(pl, item.id)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-red-500/15 hover:text-red-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="space-y-2.5">
            {activities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--p-border)] p-8 text-center text-[13px] text-[var(--p-muted)]">
                No public playlist activity yet.
              </div>
            ) : (
              activities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-4"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] text-[var(--p-fg)]">
                      <span className="font-semibold">@{profile.username}</span>{' '}
                      {act.type === 'playlist_created' && (
                        <>
                          created public playlist{' '}
                          <span className="font-medium text-[var(--brand-text)]">
                            {act.playlistTitle}
                          </span>
                        </>
                      )}
                      {act.type === 'track_added' && (
                        <>
                          added <span className="font-medium">{act.trackTitle}</span>
                          {act.trackArtist ? ` by ${act.trackArtist}` : ''} to{' '}
                          <span className="font-medium text-[var(--brand-text)]">
                            {act.playlistTitle}
                          </span>
                        </>
                      )}
                      {act.type === 'playlist_updated' && (
                        <>
                          updated playlist{' '}
                          <span className="font-medium text-[var(--brand-text)]">
                            {act.playlistTitle}
                          </span>
                        </>
                      )}
                      {act.type === 'user_followed' && act.targetUser && (
                        <>
                          started following{' '}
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
              ))
            )}
          </div>
        )}

        {(activeTab === 'followers' || activeTab === 'following') && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(activeTab === 'followers' ? followers : following).length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-[var(--p-border)] p-8 text-center text-[13px] text-[var(--p-muted)]">
                {activeTab === 'followers'
                  ? 'No followers yet.'
                  : 'Not following anyone yet.'}
              </div>
            ) : (
              (activeTab === 'followers' ? followers : following).map((u) => (
                <button
                  key={String(u.id)}
                  type="button"
                  onClick={() => onSelectUsername(u.username)}
                  className="flex items-center gap-3.5 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-4 text-left transition-colors hover:border-[var(--brand-text)]/50"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] font-mono text-[13px] font-semibold text-[var(--brand-text)]">
                    {getInitials(u.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[var(--p-fg)]">
                      {u.fullName}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[var(--p-muted)]">
                      @{u.username}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
