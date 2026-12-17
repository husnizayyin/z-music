import type { Playlist, PlaylistItem } from './music';

export interface ModulePermission {
  id?: string;
  moduleSlug: string;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canManageAll: boolean;
}

export interface UserRole {
  id: string | number;
  name: string;
  slug: string;
  description?: string;
  isSystem?: boolean;
  canAccessAdminPanel: boolean;
  modulePermissions: ModulePermission[];
}

export interface ModuleDefinition {
  id: string | number;
  slug: string;
  label: string;
  description?: string;
  category: 'core' | 'playback' | 'social' | 'administration' | 'custom';
  isSystem?: boolean;
  isActive?: boolean;
}

export interface AuthUser {
  id: string | number;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  bio: string;
  avatarUrl: string;
  createdAt: string;
  role: UserRole | null;
  followerCount: number;
  followingCount: number;
  publicPlaylistCount: number;
  totalPlaylistCount: number;
}

export interface PublicUserSummary {
  id: string | number;
  username: string;
  fullName: string;
  bio: string;
  avatarUrl: string;
  createdAt?: string;
  role?: {
    id: string | number;
    name: string;
    slug: string;
  } | null;
  followerCount: number;
  followingCount: number;
  publicPlaylistCount: number;
  totalPlaylistCount?: number;
  isFollowing: boolean;
  isOwnProfile: boolean;
  email?: string;
  phone?: string;
}

export interface MiniUser {
  id: string | number;
  username: string;
  fullName: string;
  avatarUrl: string;
  bio?: string;
}

export interface ActivityEvent {
  id: string;
  type: 'playlist_created' | 'playlist_updated' | 'track_added' | 'user_followed';
  actor: MiniUser | null;
  targetUser?: MiniUser | null;
  playlistId?: string | null;
  playlistTitle?: string;
  playlistTracks?: PlaylistItem[];
  trackTitle?: string;
  trackArtist?: string;
  trackThumbnail?: string;
  trackVideoId?: string;
  createdAt: string;
}

export interface UserProfileResponse {
  profile: PublicUserSummary;
  playlists: Playlist[];
  followers: MiniUser[];
  following: MiniUser[];
  activities: ActivityEvent[];
}

export interface AdminUserRow {
  id: string | number;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  roleId: string | number | null;
  roleName: string;
  roleSlug: string;
  createdAt: string;
}

export interface AdminRbacOverview {
  roles: UserRole[];
  modules: ModuleDefinition[];
  users: AdminUserRow[];
}

export function hasModuleAccess(
  user: AuthUser | null,
  moduleSlug: string,
  action: 'read' | 'create' | 'update' | 'delete' | 'manageAll' = 'read'
): boolean {
  if (!user?.role) return false;
  if (user.role.slug === 'super-admin') return true;
  const entry = user.role.modulePermissions?.find((m) => m.moduleSlug === moduleSlug);
  if (!entry) return false;
  switch (action) {
    case 'read':
      return Boolean(entry.canRead || entry.canManageAll);
    case 'create':
      return Boolean(entry.canCreate || entry.canManageAll);
    case 'update':
      return Boolean(entry.canUpdate || entry.canManageAll);
    case 'delete':
      return Boolean(entry.canDelete || entry.canManageAll);
    case 'manageAll':
      return Boolean(entry.canManageAll);
    default:
      return false;
  }
}
