import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getOrders } from '../api/orders';
import { formatDateForApi } from '../lib/format';
import { queryKeys } from '../lib/query';
import { useRealtimeConnected } from '../store/realtime';

export const ORDERS_LIMIT = 50;

/** Опрос списка: при живом SSE — редкий страховочный, без него — как раньше. */
export const ORDERS_POLL_FALLBACK_MS = 120_000;
export const ORDERS_POLL_MS = 30_000;

/**
 * Начало окна списка заказов: начало суток два дня назад по локальному
 * времени (вместо фиксированного 2024-01-01 — не тянем годы истории).
 */
export function getOrdersDateFrom(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
  return formatDateForApi(start);
}

/**
 * Единый запрос списка заказов. Layout (счётчики) и OrdersPage используют
 * один и тот же ключ, поэтому на первой странице выполняется один запрос.
 */
export function useOrdersList(page = 1) {
  const realtimeConnected = useRealtimeConnected();
  const dateFrom = getOrdersDateFrom();

  return useQuery({
    queryKey: queryKeys.orders(page, dateFrom),
    queryFn: () => getOrders({ page, limit: ORDERS_LIMIT, dateFrom }),
    refetchInterval: realtimeConnected ? ORDERS_POLL_FALLBACK_MS : ORDERS_POLL_MS,
    placeholderData: keepPreviousData,
  });
}
