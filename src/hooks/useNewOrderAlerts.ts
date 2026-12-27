import { useEffect, useRef } from 'react';
import { getOrderIdentity, getOrderStatus } from '../lib/orderFilters';
import { announceNewOrders, markOrdersKnown } from '../lib/orderNotifications';
import type { OrderSummary } from '../types/api';

/**
 * Сигнал о новых заказах по данным списка (страховка к SSE): при первой
 * загрузке заказы только запоминаются, далее о каждом новом ID сообщается
 * один раз (повторы с SSE отсекает announceNewOrders).
 *
 * Сигналим только о заказах в статусе «Новый» (0): заказ может впервые попасть
 * в список и по другой причине — например, подняться наверх после изменения
 * (у orders.log_timestamp на сервере ON UPDATE CURRENT_TIMESTAMP).
 */
export function useNewOrderAlerts(orders: OrderSummary[] | undefined) {
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!orders) return;

    const ids = orders.map(getOrderIdentity).filter((identity) => identity.length > 0);

    if (!initializedRef.current) {
      initializedRef.current = true;
      markOrdersKnown(ids);
      return;
    }

    markOrdersKnown(
      orders.filter((order) => getOrderStatus(order) !== 0).map(getOrderIdentity).filter(Boolean),
    );
    announceNewOrders(ids);
  }, [orders]);
}
