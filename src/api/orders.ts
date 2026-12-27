import { request, scopedPath, unwrapData } from './client';
import { STATUS_TRANSITIONS, type HandoffWithoutCourierReason } from '../lib/statuses';
import type {
  ApiEnvelope,
  HandoffCodeData,
  OrderDetailsData,
  OrdersData,
} from '../types/api';

export async function getOrders(params: {
  page?: number;
  limit?: number;
  dateFrom?: string;
}) {
  const payload = await request<ApiEnvelope<OrdersData>>(
    scopedPath(
      { packer: '/api/employee/packer/orders', business: '/api/business/orders' },
      {
        page: params.page ?? 1,
        limit: params.limit ?? 10,
        date_from: params.dateFrom,
      },
    ),
  );

  return unwrapData(payload);
}

export async function getOrderDetails(orderId: string | number) {
  const payload = await request<ApiEnvelope<OrderDetailsData>>(
    scopedPath({
      packer: `/api/employee/packer/orders/${orderId}`,
      business: `/api/business/orders/${orderId}`,
    }),
  );

  return unwrapData(payload);
}

/**
 * Смена статуса заказа: 1 — принят, 11 — просмотрен, 12 — собирается, 2 — готов.
 * Комплектовщик: PATCH .../status { status }, бизнес-токен: PATCH .../status/<transition>.
 */
export async function updateOrderStatus(orderId: string | number, nextStatus: number) {
  const transitionPath = STATUS_TRANSITIONS[nextStatus];
  if (!transitionPath) {
    throw new Error(`Переход в статус ${nextStatus} не поддерживается`);
  }

  await request(
    scopedPath({
      packer: `/api/employee/packer/orders/${orderId}/status`,
      business: `/api/businesses/orders/${orderId}/status/${transitionPath}`,
    }),
    {
      method: 'PATCH',
      expectedStatus: 200,
      body: JSON.stringify({ status: nextStatus }),
    },
  );

  return true;
}

export async function cancelOrder(orderId: string | number, status: number) {
  await request(
    scopedPath({
      packer: `/api/employee/packer/orders/${orderId}/status/cancel`,
      business: `/api/businesses/orders/${orderId}/status/cancel`,
    }),
    {
      method: 'PATCH',
      expectedStatus: 200,
      body: JSON.stringify({ status }),
    },
  );

  return true;
}

export async function updateOrderItemAmount(params: {
  orderId: string | number;
  itemRelationId: string | number;
  amount: number;
}) {
  await request(
    scopedPath({
      packer: `/api/employee/packer/orders/${params.orderId}/items/${params.itemRelationId}`,
      business: `/api/business/orders/${params.orderId}/items/${params.itemRelationId}`,
    }),
    {
      method: 'PATCH',
      expectedStatus: 200,
      body: JSON.stringify({ amount: params.amount }),
    },
  );

  return true;
}

/** Одноразовый 4-значный код, который курьер вводит при получении заказа (статус 2 → 21). */
export async function createHandoffCode(orderId: string | number) {
  const payload = await request<ApiEnvelope<HandoffCodeData>>(
    scopedPath({
      packer: `/api/employee/packer/orders/${orderId}/handoff-code`,
      business: `/api/businesses/orders/${orderId}/handoff-code`,
    }),
    { method: 'POST' },
  );

  const data = unwrapData(payload);
  if (!data?.code) {
    throw new Error('Сервер не вернул код выдачи');
  }
  return data;
}

/** «Выдан без курьера»: клиент забрал сам, своя доставка или клиент отказался. */
export async function handoffWithoutCourier(
  orderId: string | number,
  reason: HandoffWithoutCourierReason,
) {
  await request(
    scopedPath({
      packer: `/api/employee/packer/orders/${orderId}/handoff`,
      business: `/api/businesses/orders/${orderId}/handoff`,
    }),
    {
      method: 'POST',
      expectedStatus: 200,
      body: JSON.stringify({ reason }),
    },
  );

  return true;
}
