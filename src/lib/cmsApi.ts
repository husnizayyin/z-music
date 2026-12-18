import type {
  ActivityEvent,
  AdminRbacOverview,
  AuthUser,
  ModuleDefinition,
  ModulePermission,
  PublicUserSummary,
  UserProfileResponse,
  UserRole,
} from '../types/auth';
import type { Playlist, PlaylistItem, PlaylistVisibility } from '../types/music';
import { getGaClientId } from './analytics';

const API_BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-ga-client-id': getGaClientId(),
      ...(init?.headers || {}),
    },
    ...init,
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const msg =
      typeof data.error === 'string'
        ? data.error
        : typeof data.message === 'string'
          ? data.message
          : `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}

export const cmsApi = {
  // Auth & Session
  async getMe(): Promise<{ user: AuthUser | null }> {
    return request('/zmusic/auth/me', { method: 'GET' });
  },

  async register(payload: {
    username: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ user: AuthUser }> {
    return request('/zmusic/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async login(payload: { identifier: string; password: string }): Promise<{ user: AuthUser }> {
    return request('/zmusic/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<{ ok: boolean }> {
    return request('/zmusic/auth/logout', { method: 'POST' });
  },

  async updateProfile(payload: {
    fullName?: string;
    username?: string;
    phone?: string;
    bio?: string;
    avatarUrl?: string;
    password?: string;
    confirmPassword?: string;
  }): Promise<{ user: AuthUser }> {
    return request('/zmusic/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Playlists
  async getMyPlaylists(): Promise<{ playlists: Playlist[] }> {
    return request('/zmusic/playlists', { method: 'GET' });
  },

  async createPlaylist(payload: {
    name: string;
    description?: string;
    visibility?: PlaylistVisibility;
    items?: PlaylistItem[];
  }): Promise<{ playlist: Playlist }> {
    return request('/zmusic/playlists', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updatePlaylist(
    id: string,
    payload: {
      name?: string;
      description?: string;
      visibility?: PlaylistVisibility;
      items?: PlaylistItem[];
    }
  ): Promise<{ playlist: Playlist }> {
    return request(`/zmusic/playlists/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deletePlaylist(id: string): Promise<{ deleted: boolean }> {
    return request(`/zmusic/playlists/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Play Queue
  async getQueue(): Promise<{ items: PlaylistItem[]; autoNext: boolean }> {
    return request('/zmusic/queue', { method: 'GET' });
  },

  async saveQueue(payload: {
    items: PlaylistItem[];
    autoNext: boolean;
  }): Promise<{ items: PlaylistItem[]; autoNext: boolean }> {
    return request('/zmusic/queue', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Social: Users, Profiles, Follow, Activity Feed
  async listUsers(query = ''): Promise<{ users: PublicUserSummary[] }> {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    return request(`/zmusic/users${qs}`, { method: 'GET' });
  },

  async getUserProfile(username: string): Promise<UserProfileResponse> {
    return request(`/zmusic/users/${encodeURIComponent(username.toLowerCase())}`, {
      method: 'GET',
    });
  },

  async followUser(userId: string | number): Promise<{ following: boolean }> {
    return request(`/zmusic/follow/${encodeURIComponent(String(userId))}`, {
      method: 'POST',
    });
  },

  async unfollowUser(userId: string | number): Promise<{ following: boolean }> {
    return request(`/zmusic/follow/${encodeURIComponent(String(userId))}`, {
      method: 'DELETE',
    });
  },

  async getFeed(
    scope: 'following' | 'global' = 'following'
  ): Promise<{
    activities: ActivityEvent[];
    requiresAuth?: boolean;
    emptyFollowing?: boolean;
  }> {
    return request(`/zmusic/feed?scope=${scope}`, { method: 'GET' });
  },

  // Admin RBAC
  async getAdminRbac(): Promise<AdminRbacOverview> {
    return request('/zmusic/admin/rbac', { method: 'GET' });
  },

  async createRole(payload: {
    name: string;
    slug: string;
    description?: string;
    canAccessAdminPanel?: boolean;
    modulePermissions: ModulePermission[];
  }): Promise<{ role: UserRole }> {
    return request('/zmusic/admin/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateRole(
    id: string | number,
    payload: {
      name?: string;
      description?: string;
      canAccessAdminPanel?: boolean;
      modulePermissions?: ModulePermission[];
    }
  ): Promise<{ role: UserRole }> {
    return request(`/zmusic/admin/roles/${encodeURIComponent(String(id))}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteRole(id: string | number): Promise<{ deleted: boolean }> {
    return request(`/zmusic/admin/roles/${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
    });
  },

  async createModule(payload: {
    slug: string;
    label: string;
    description?: string;
    category?: ModuleDefinition['category'];
  }): Promise<{ module: ModuleDefinition }> {
    return request('/zmusic/admin/modules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteModule(id: string | number): Promise<{ deleted: boolean }> {
    return request(`/zmusic/admin/modules/${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
    });
  },

  async assignUserRole(
    userId: string | number,
    roleId: string | number
  ): Promise<{ user: { id: string | number; roleId: string | number; roleName: string; roleSlug: string } }> {
    return request(`/zmusic/admin/users/${encodeURIComponent(String(userId))}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ roleId }),
    });
  },
};
