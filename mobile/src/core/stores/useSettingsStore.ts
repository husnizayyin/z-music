import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CountryCode, Language } from '@/shared/types/domain';
import type { ThemeMode } from '@/core/theme/tokens';

const STORAGE_KEY = 'zmusic_settings_v1';

interface SettingsState {
  theme: ThemeMode;
  lang: Language;
  country: CountryCode;
  autoNext: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleLang: () => void;
  setCountry: (country: CountryCode) => void;
  toggleAutoNext: () => void;
}

const persist = (state: Pick<SettingsState, 'theme' | 'lang' | 'country' | 'autoNext'>) => {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  theme: 'dark',
  lang: 'id',
  country: 'ID',
  autoNext: true,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SettingsState>;
        set({
          theme: parsed.theme === 'light' ? 'light' : 'dark',
          lang: parsed.lang === 'en' ? 'en' : 'id',
          country: parsed.country ?? 'ID',
          autoNext: parsed.autoNext !== false,
          hydrated: true,
        });
        return;
      }
    } catch {
      // ignore
    }
    set({ hydrated: true });
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: next });
    const s = get();
    persist({ theme: next, lang: s.lang, country: s.country, autoNext: s.autoNext });
  },

  setTheme: (theme) => {
    set({ theme });
    const s = get();
    persist({ theme, lang: s.lang, country: s.country, autoNext: s.autoNext });
  },

  toggleLang: () => {
    const next: Language = get().lang === 'id' ? 'en' : 'id';
    set({ lang: next });
    const s = get();
    persist({ theme: s.theme, lang: next, country: s.country, autoNext: s.autoNext });
  },

  setCountry: (country) => {
    set({ country });
    const s = get();
    persist({ theme: s.theme, lang: s.lang, country, autoNext: s.autoNext });
  },

  toggleAutoNext: () => {
    const next = !get().autoNext;
    set({ autoNext: next });
    const s = get();
    persist({ theme: s.theme, lang: s.lang, country: s.country, autoNext: next });
  },
}));
