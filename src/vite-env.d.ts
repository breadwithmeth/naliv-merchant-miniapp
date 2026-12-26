/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Базовый URL backend API, например https://njt25.naliv.kz (без завершающего слэша). */
  readonly VITE_API_URL?: string;
  /** 'false' — скрыть старый вход по токену магазина на экране входа. */
  readonly VITE_LEGACY_LOGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
