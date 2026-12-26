import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Выбор пользователя; «system» — как в системе (или как в Telegram). */
export type ThemePreference = 'dark' | 'day' | 'system';

/** Ключ совпадает со встроенным скриптом в index.html. */
export const THEME_STORAGE_KEY = 'picker_theme';

type ThemeState = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      preference: 'system',
      setPreference: (preference) => set({ preference }),
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ preference: state.preference }),
    },
  ),
);

export const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: 'dark', label: 'Тёмная' },
  { value: 'day', label: 'Дневная' },
  { value: 'system', label: 'Как в системе' },
];
