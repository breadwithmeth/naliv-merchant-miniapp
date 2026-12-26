import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Ключ старого режима (токен магазина), из которого мигрируем существующих пользователей. */
export const LEGACY_AUTH_TOKEN_KEY = 'auth_token';
const AUTH_STORAGE_KEY = 'picker_auth';

export type AuthMode = 'packer' | 'business';

export type PackerEmployee = {
  employee_id: number;
  login: string;
  name?: string | null;
  access_level?: string | null;
};

type PersistedAuth = {
  mode: AuthMode | null;
  token: string | null;
  employee: PackerEmployee | null;
  businessId: number | null;
  businessName: string | null;
};

type AuthState = PersistedAuth & {
  /** Сообщение для экрана входа/выбора магазина (не сохраняется). */
  notice: string | null;
  loginAsPacker: (token: string, employee: PackerEmployee) => void;
  loginWithBusinessToken: (token: string) => void;
  selectBusiness: (business: { id: number; name?: string | null }) => void;
  clearBusiness: (notice?: string) => void;
  logout: (notice?: string) => void;
  setNotice: (notice: string | null) => void;
};

const EMPTY_AUTH: PersistedAuth = {
  mode: null,
  token: null,
  employee: null,
  businessId: null,
  businessName: null,
};

function readLegacyToken() {
  try {
    return localStorage.getItem(LEGACY_AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function removeLegacyToken() {
  try {
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
  } catch {
    // localStorage может быть недоступен (приватный режим) — не критично.
  }
}

/**
 * Начальное состояние используется только если в хранилище ещё нет `picker_auth`:
 * тогда старый `auth_token` переносится в режим 'business', чтобы текущие
 * пользователи не разлогинились.
 */
function initialAuth(): PersistedAuth {
  const legacyToken = readLegacyToken();
  if (legacyToken) {
    return { ...EMPTY_AUTH, mode: 'business', token: legacyToken };
  }
  return EMPTY_AUTH;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      ...initialAuth(),
      notice: null,
      loginAsPacker: (token, employee) => {
        removeLegacyToken();
        set({
          mode: 'packer',
          token,
          employee,
          businessId: null,
          businessName: null,
          notice: null,
        });
      },
      loginWithBusinessToken: (token) => {
        removeLegacyToken();
        set({
          mode: 'business',
          token,
          employee: null,
          businessId: null,
          businessName: null,
          notice: null,
        });
      },
      selectBusiness: (business) =>
        set({
          businessId: business.id,
          businessName: business.name ?? null,
          notice: null,
        }),
      clearBusiness: (notice) =>
        set({ businessId: null, businessName: null, notice: notice ?? null }),
      logout: (notice) => {
        removeLegacyToken();
        set({ ...EMPTY_AUTH, notice: notice ?? null });
      },
      setNotice: (notice) => set({ notice }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state): PersistedAuth => ({
        mode: state.mode,
        token: state.token,
        employee: state.employee,
        businessId: state.businessId,
        businessName: state.businessName,
      }),
    },
  ),
);

export function isAuthenticated(state: PersistedAuth) {
  return Boolean(state.token && state.mode);
}

/** Есть всё нужное для рабочих страниц: в режиме комплектовщика — выбранный магазин. */
export function hasWorkspace(state: PersistedAuth) {
  if (!isAuthenticated(state)) return false;
  return state.mode === 'business' || state.businessId !== null;
}
