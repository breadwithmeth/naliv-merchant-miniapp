import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { buildUrl, handleAuthFailure } from '../api/client';
import { announceNewOrders } from '../lib/orderNotifications';
import { queryKeys } from '../lib/query';
import { readSseStream, SseHttpError, type SseMessage } from '../lib/sse';
import { useAuthStore } from '../store/auth';
import { useRealtimeStore } from '../store/realtime';

const BACKOFF_START_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;
/** Сервер шлёт heartbeat каждые 25 с; дольше тишины — соединение считаем мёртвым. */
const IDLE_TIMEOUT_MS = 70_000;

type OrderStatusEvent = {
  order_id?: number | string;
  status?: number | string;
  at?: string;
};

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * SSE-канал изменений статусов заказов текущего магазина.
 * - комплектовщик: GET /api/employee/packer/events?business_id=
 * - токен магазина: GET /api/business/events
 * Токен передаётся только заголовком Authorization. При обрыве —
 * переподключение с экспоненциальной задержкой 1 с → 30 с; при выходе или
 * смене магазина поток прерывается.
 */
export function useOrderEvents() {
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);
  const mode = useAuthStore((state) => state.mode);
  const businessId = useAuthStore((state) => state.businessId);

  useEffect(() => {
    const setStatus = useRealtimeStore.getState().setStatus;
    const markEvent = useRealtimeStore.getState().markEvent;

    if (!token || !mode || (mode === 'packer' && businessId === null)) {
      setStatus('idle');
      return undefined;
    }

    const url =
      mode === 'packer'
        ? buildUrl(`/api/employee/packer/events?business_id=${businessId}`)
        : buildUrl('/api/business/events');

    const lifetime = new AbortController();

    const handleMessage = (message: SseMessage, isReconnect: boolean) => {
      markEvent();

      if (message.event === 'ready') {
        setStatus('open');
        // Во время обрыва события могли потеряться — перечитываем список.
        if (isReconnect) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.ordersAll() });
        }
        return;
      }

      if (message.event === 'order_status') {
        const data = parseJson<OrderStatusEvent>(message.data);
        if (!data?.order_id) return;

        void queryClient.invalidateQueries({ queryKey: queryKeys.ordersAll() });
        void queryClient.invalidateQueries({ queryKey: queryKeys.order(data.order_id) });

        if (Number(data.status) === 0) {
          announceNewOrders([data.order_id]);
        }
      }
    };

    const run = async () => {
      let backoff = BACKOFF_START_MS;
      let attempt = 0;

      while (!lifetime.signal.aborted) {
        const isReconnect = attempt > 0;
        attempt += 1;
        setStatus('connecting');

        const connection = new AbortController();
        const abortConnection = () => connection.abort();
        lifetime.signal.addEventListener('abort', abortConnection, { once: true });

        let idleTimer = 0;
        const resetIdleTimer = () => {
          window.clearTimeout(idleTimer);
          idleTimer = window.setTimeout(abortConnection, IDLE_TIMEOUT_MS);
        };

        try {
          resetIdleTimer();
          await readSseStream({
            url,
            headers: { Authorization: `Bearer ${token}` },
            signal: connection.signal,
            onActivity: resetIdleTimer,
            onMessage: (message) => {
              if (message.event === 'ready') backoff = BACKOFF_START_MS;
              handleMessage(message, isReconnect);
            },
          });
        } catch (error) {
          if (lifetime.signal.aborted) break;

          if (
            error instanceof SseHttpError &&
            (error.status === 401 || error.status === 403)
          ) {
            setStatus('error');
            // Смена авторизации перезапустит эффект (или размонтирует Layout).
            handleAuthFailure(error.status, error.message);
            break;
          }
        } finally {
          window.clearTimeout(idleTimer);
          lifetime.signal.removeEventListener('abort', abortConnection);
        }

        if (lifetime.signal.aborted) break;

        setStatus('error');
        await sleep(backoff, lifetime.signal);
        backoff = Math.min(backoff * 2, BACKOFF_MAX_MS);
      }
    };

    void run();

    return () => {
      lifetime.abort();
      setStatus('idle');
    };
  }, [businessId, mode, queryClient, token]);
}
