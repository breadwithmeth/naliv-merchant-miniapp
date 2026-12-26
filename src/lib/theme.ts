import { useEffect } from 'react';
import { useThemeStore, type ThemePreference } from '../store/theme';
import { getTelegramWebApp, syncTelegramColors } from '../telegram/webApp';

export type ColorScheme = 'dark' | 'day';

function systemScheme(): ColorScheme {
  // Внутри Telegram тему задаёт клиент Telegram. Вне его telegram-web-app.js
  // всё равно создаёт WebApp с colorScheme 'light' — поэтому проверяем initData.
  const webApp = getTelegramWebApp();
  const telegramScheme = webApp?.initData ? webApp.colorScheme : undefined;
  if (telegramScheme) return telegramScheme === 'light' ? 'day' : 'dark';

  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'dark';
  }
  return 'dark';
}

export function resolveScheme(preference: ThemePreference): ColorScheme {
  return preference === 'system' ? systemScheme() : preference;
}

/** Цвет токена в виде #rrggbb (для meta theme-color и Telegram). */
export function readTokenHex(name: string) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`);
  const channels = raw
    .trim()
    .split(/\s+/)
    .map((value) => Number.parseInt(value, 10));
  if (channels.length < 3 || channels.some((value) => !Number.isFinite(value))) return null;
  return `#${channels
    .slice(0, 3)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function applyColorScheme(scheme: ColorScheme) {
  const root = document.documentElement;
  root.dataset.theme = scheme;
  root.style.colorScheme = scheme === 'day' ? 'light' : 'dark';

  const background = readTokenHex('bg');
  if (!background) return;

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', background);
  syncTelegramColors(background);
}

/** Применяет тему и следит за сменой системной темы / темы Telegram. */
export function useThemeSync() {
  const preference = useThemeStore((state) => state.preference);

  useEffect(() => {
    const apply = () => applyColorScheme(resolveScheme(preference));
    apply();

    if (preference !== 'system') return undefined;

    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: light)')
        : null;
    media?.addEventListener?.('change', apply);

    const webApp = getTelegramWebApp();
    webApp?.onEvent?.('themeChanged', apply);

    return () => {
      media?.removeEventListener?.('change', apply);
      webApp?.offEvent?.('themeChanged', apply);
    };
  }, [preference]);
}
