import { request, scopedPath, unwrapData } from './client';
import type {
  ApiEnvelope,
  CourierLocationsData,
  CourierReportOrder,
  CourierReportData,
  CourierShift,
  CourierShiftDocument,
  CourierShiftDocumentsData,
  PaymentTypeSummary,
} from '../types/api';

export async function getCourierLocations(orderId?: string | number) {
  const payload = await request<ApiEnvelope<CourierLocationsData>>(
    scopedPath(
      {
        packer: '/api/employee/packer/couriers/locations',
        business: '/api/businesses/couriers/locations',
      },
      { order_id: orderId },
    ),
  );

  return unwrapData(payload);
}

export async function getCourierReports(params: {
  startDate: string;
  endDate: string;
  timeZone?: string;
}) {
  const payload = await request<ApiEnvelope<CourierReportData>>(
    scopedPath(
      {
        packer: '/api/employee/packer/reports/couriers',
        business: '/api/businesses/reports/couriers',
      },
      {
        start_date: params.startDate,
        end_date: params.endDate,
        timezone: params.timeZone,
      },
    ),
  );

  return unwrapData(payload);
}

/**
 * Отчёты по сменам отдают поля смены во вложенном объекте:
 * `{ courier, shift: { id, started_at, ended_at, status, is_closed }, totals, ... }`.
 * Страницы читают их с верхнего уровня, поэтому разворачиваем `shift` здесь.
 */
export function normalizeCourierShift(raw: CourierShift): CourierShift {
  const nested = raw.shift as
    | { id?: string | number | null; started_at?: string | null; ended_at?: string | null; status?: string | null }
    | undefined;
  const base = normalizeShiftLists(raw);
  if (!nested || typeof nested !== 'object') return base;
  return {
    ...base,
    shift_id: raw.shift_id ?? nested.id ?? null,
    id: raw.id ?? nested.id ?? null,
    started_at: raw.started_at ?? nested.started_at ?? null,
    ended_at: raw.ended_at ?? nested.ended_at ?? null,
    status: raw.status ?? nested.status ?? null,
    courier_id: raw.courier_id ?? raw.courier?.courier_id ?? null,
  };
}

type ShiftReportPaymentType = PaymentTypeSummary & {
  not_canceled?: number | string | null;
  canceled?: number | string | null;
};

type ShiftReportOrder = CourierReportOrder & {
  amount_total?: number | string | null;
  delivery_cost?: number | string | null;
  payment_type_name?: string | null;
  is_canceled?: boolean | null;
};

/**
 * Отчёт по одной смене отдаёт разрезы в своих именах полей
 * (payment_type_name, not_canceled, amount_total, created_at, is_canceled).
 * Приводим их к общим типам страниц.
 */
function normalizeShiftLists(raw: CourierShift): CourierShift {
  const paymentTypes = (raw.payment_types as ShiftReportPaymentType[] | undefined)?.map((type) => ({
    ...type,
    name: type.name ?? type.payment_type_name ?? null,
    orders: type.orders ?? type.orders_count ?? type.not_canceled ?? null,
  }));
  const orders = (raw.orders as ShiftReportOrder[] | undefined)?.map((order) => ({
    ...order,
    order_created: order.order_created ?? order.created_at ?? null,
    payment_type: order.payment_type ?? (order.payment_type_name ? { name: order.payment_type_name } : null),
    delivery_price: order.delivery_price ?? order.delivery_cost ?? null,
    cost_summary:
      order.amount_total !== undefined && order.amount_total !== null
        ? { total_sum: order.amount_total }
        : (order as { cost_summary?: unknown }).cost_summary,
    current_status:
      order.current_status ?? (order.is_canceled ? { status: 5, status_name: 'Отменён' } : null),
  }));
  return {
    ...raw,
    ...(paymentTypes ? { payment_types: paymentTypes } : {}),
    ...(orders ? { orders } : {}),
  };
}

export async function getCourierShifts(courierId?: string | number) {
  const payload = await request<ApiEnvelope<CourierShift[] | CourierShift>>(
    scopedPath(
      {
        packer: '/api/employee/packer/reports/courier-shifts',
        business: '/api/businesses/reports/courier-shifts',
      },
      { courier_id: courierId },
    ),
  );

  const data = unwrapData(payload);
  if (Array.isArray(data)) return data.map(normalizeCourierShift);

  if (data && typeof data === 'object') {
    const maybeItems = (data as { shifts?: CourierShift[]; items?: CourierShift[] })
      .shifts ?? (data as { items?: CourierShift[] }).items;
    return (maybeItems ?? []).map(normalizeCourierShift);
  }

  return [];
}

export async function getCourierShiftDetail(params: {
  shiftId: string | number;
  courierId: string | number;
}) {
  const payload = await request<ApiEnvelope<CourierShift>>(
    scopedPath(
      {
        packer: `/api/employee/packer/reports/courier-shifts/${params.shiftId}`,
        business: `/api/businesses/reports/courier-shifts/${params.shiftId}`,
      },
      { courier_id: params.courierId },
    ),
  );

  const data = unwrapData(payload);
  return data ? normalizeCourierShift(data) : data;
}

export async function getCourierShiftDocuments(params: {
  courierId?: string | number;
  shiftId?: string | number;
  page?: number;
  limit?: number;
} = {}) {
  const payload = await request<ApiEnvelope<CourierShiftDocumentsData>>(
    scopedPath(
      {
        packer: '/api/employee/packer/reports/courier-shift-documents',
        business: '/api/businesses/reports/courier-shift-documents',
      },
      {
        courier_id: params.courierId,
        shift_id: params.shiftId,
        page: params.page,
        limit: params.limit,
      },
    ),
  );

  const data = unwrapData(payload);
  return {
    documents: data?.documents ?? [],
    pagination: data?.pagination,
  };
}

export async function getCourierShiftDocument(documentId: string | number) {
  const payload = await request<ApiEnvelope<{ document?: CourierShiftDocument }>>(
    scopedPath({
      packer: `/api/employee/packer/reports/courier-shift-documents/${documentId}`,
      business: `/api/businesses/reports/courier-shift-documents/${documentId}`,
    }),
  );

  return unwrapData(payload)?.document ?? null;
}
