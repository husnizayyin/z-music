import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthUser } from '@/shared/types/domain';

const SESSION_KEY = 'zmusic_session_v1';
const USERS_KEY = 'zmusic_users_v1';

interface StoredAccount {
  user: AuthUser;
  password: string;
}

interface AuthState {
  user: AuthUser | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (payload: {
    username: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (patch: Partial<Pick<AuthUser, 'fullName' | 'username' | 'phone' | 'bio' | 'avatarUrl'>>) => Promise<void>;
  logout: () => Promise<void>;
}

const DEFAULT_DEMO_ACCOUNT: StoredAccount = {
  password: 'password123',
  user: {
    id: 'usr-demo',
    username: 'listener',
    fullName: 'Z Music Listener',
    email: 'listener@zmusic.app',
    phone: '+6281200000000',
    bio: 'Late-night acoustic & indie listening room.',
    role: 'customer',
    createdAt: new Date().toISOString(),
    followersCount: 12,
    followingCount: 8,
  },
};

async function loadAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [DEFAULT_DEMO_ACCOUNT];
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(SESSION_KEY);
      if (raw) {
        const user = JSON.parse(raw) as AuthUser;
        set({ user, hydrated: true });
        return;
      }
    } catch {
      // ignore
    }
    set({ hydrated: true });
  },

  login: async (identifier, password) => {
    const normalized = identifier.trim().toLowerCase().replace(/^@/, '');
    const accounts = await loadAccounts();
    const match = accounts.find(
      (a) =>
        (a.user.username.toLowerCase() === normalized ||
          a.user.email.toLowerCase() === normalized) &&
        a.password === password
    );

    if (!match) {
      return { ok: false, error: 'INVALID_CREDENTIALS' };
    }

    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(match.user));
    set({ user: match.user });
    return { ok: true };
  },

  register: async ({ username, fullName, email, phone, password }) => {
    const cleanUsername = username.trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '');
    const cleanEmail = email.trim().toLowerCase();
    const accounts = await loadAccounts();

    if (accounts.some((a) => a.user.username.toLowerCase() === cleanUsername)) {
      return { ok: false, error: 'Username sudah digunakan.' };
    }
    if (accounts.some((a) => a.user.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'Email sudah terdaftar.' };
    }

    const newUser: AuthUser = {
      id: `usr-${Date.now()}`,
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: phone.trim(),
      bio: 'Z Music Studio Listening Room.',
      role: 'customer',
      createdAt: new Date().toISOString(),
      followersCount: 0,
      followingCount: 0,
    };

    const nextAccounts = [...accounts, { user: newUser, password }];
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(nextAccounts));
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
    set({ user: newUser });
    return { ok: true };
  },

  updateProfile: async (patch) => {
    const current = get().user;
    if (!current) return;
    const updated: AuthUser = {
      ...current,
      ...patch,
      username: patch.username
        ? patch.username.trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '')
        : current.username,
    };

    const accounts = await loadAccounts();
    const nextAccounts = accounts.map((a) =>
      a.user.id === current.id ? { ...a, user: updated } : a
    );
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(nextAccounts));
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    set({ user: updated });
  },

  logout: async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    set({ user: null });
  },
}));
