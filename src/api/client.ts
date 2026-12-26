import { useAuthStore } from '../store/auth';
import type { ApiEnvelope } from '../types/api';

const DEFAULT_API_URL = 'https://njt25.naliv.kz';

export const BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(
  /\/+$/,
  '',
);

export class ApiError extends Error {
  status: number;
  payload: unknown;
  /** `error.details` из ответа сервера, если есть. */
  details: unknown;
  /** Через сколько секунд можно повторить (например, «Готов» раньше минимального времени сборки). */
  retryAfterSeconds: number | null;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
    this.details = readErrorDetails(payload);
    this.retryAfterSeconds = readRetryAfter(this.details);
  }
}

type QueryValue = string | number | null | undefined;

type RequestOptions = RequestInit & {
  expectedStatus?: number;
  /** Не подставлять токен и не обрабатывать 401/403 как выход (запрос логина). */
  skipAuth?: boolean;
};

export function getAuthToken() {
  return useAuthStore.getState().token;
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token ?? ''}`,
  };
}

export function buildUrl(path: string) {
  if (path.startsWith('http')) return path;
  return `${BASE_URL}${path}`;
}

export function isPackerMode() {
  return useAuthStore.getState().mode === 'packer';
}

/**
 * Путь с учётом режима входа. В режиме комплектовщика к каждому запросу
 * добавляется `business_id` выбранного магазина.
 */
export function scopedPath(
  paths: { packer: string; business: string },
  query: Record<string, QueryValue> = {},
) {
  const { mode, businessId } = useAuthStore.getState();
  const params = new URLSearchParams();

  if (mode === 'packer' && businessId !== null) {
    params.set('business_id', String(businessId));
  }

  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    params.set(key, String(value));
  });

  const base = mode === 'packer' ? paths.packer : paths.business;
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}

async function parseResponse(response: Response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function resolveErrorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === 'object') {
    const envelope = payload as ApiEnvelope<unknown>;
    return envelope.error?.message || envelope.message || fallback;
  }

  if (typeof payload === 'string' && payload.trim() && payload.length < 300) {
    return payload;
  }
  return fallback;
}

function readErrorDetails(payload: unknown) {
  if (!payload || typeof payload !== 'object') return undefined;
  const envelope = payload as ApiEnvelope<unknown>;
  return envelope.error?.details ?? (payload as { details?: unknown }).details;
}

function readRetryAfter(details: unknown) {
  if (!details || typeof details !== 'object') return null;
  const raw = (details as { retry_after_seconds?: unknown }).retry_after_seconds;
  const value = typeof raw === 'string' ? Number(raw) : raw;
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.ceil(value)
    : null;
}

const STORE_ACCESS_PATTERN = /магазин|бизнес/i;

/**
 * Реакция на 401/403 (общая для обычных запросов и SSE).
 * - 401: выход, переход на /login (маршруты сами перенаправят).
 * - 403 комплектовщика с сообщением о доступе к магазину: назад к выбору магазина.
 * - прочие 403: выход, как раньше.
 */
export function handleAuthFailure(status: number, message: string) {
  const auth = useAuthStore.getState();
  if (!auth.token) return;

  if (status === 401) {
    auth.logout('Сессия истекла. Войдите снова.');
    return;
  }

  if (status === 403) {
    if (auth.mode === 'packer' && STORE_ACCESS_PATTERN.test(message)) {
      auth.clearBusiness(message);
      return;
    }
    auth.logout(message || 'Доступ запрещен');
  }
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { expectedStatus, headers, skipAuth, ...init } = options;
  const baseHeaders: Record<string, string> = skipAuth
    ? { 'Content-Type': 'application/json' }
    : getAuthHeaders();

  const response = await fetch(buildUrl(path), {
    ...init,
    headers: {
      ...baseHeaders,
      ...headers,
    },
  });

  const payload = await parseResponse(response);
  const statusMismatch =
    expectedStatus !== undefined && response.status !== expectedStatus;

  if (!response.ok || statusMismatch) {
    const message = resolveErrorMessage(payload, `HTTP ${response.status}`);

    if (!skipAuth && (response.status === 401 || response.status === 403)) {
      handleAuthFailure(response.status, message);
    }

    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}

export function unwrapData<T>(payload: ApiEnvelope<T> | T): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data as T;
  }

  return payload as T;
}
