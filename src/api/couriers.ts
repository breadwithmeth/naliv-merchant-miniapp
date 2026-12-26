import { request, unwrapData } from './client';
import type {
  ApiEnvelope,
  CourierLocationsData,
  CourierReportData,
  CourierShift,
  CourierShiftDocument,
  CourierShiftDocumentsData,
} from '../types/api';

export async function getCourierLocations(orderId?: string | number) {
  const params = new URLSearchParams();
  if (orderId) params.set('order_id', String(orderId));

  const suffix = params.toString() ? `?${params.toString()}` : '';
  const payload = await request<ApiEnvelope<CourierLocationsData>>(
    `/api/businesses/couriers/locations${suffix}`,
  );

  return unwrapData(payload);
}

export async function getCourierReports(params: {
  startDate: string;
  endDate: string;
  timeZone?: string;
}) {
  const searchParams = new URLSearchParams({
    start_date: params.startDate,
    end_date: params.endDate,
  });
  if (params.timeZone) searchParams.set('timezone', params.timeZone);

  const payload = await request<ApiEnvelope<CourierReportData>>(
    `/api/businesses/reports/couriers?${searchParams.toString()}`,
  );

  return unwrapData(payload);
}

export async function getCourierShifts(courierId?: string | number) {
  const params = new URLSearchParams();
  if (courierId) params.set('courier_id', String(courierId));

  const suffix = params.toString() ? `?${params.toString()}` : '';
  const payload = await request<ApiEnvelope<CourierShift[] | CourierShift>>(
    `/api/businesses/reports/courier-shifts${suffix}`,
  );

  const data = unwrapData(payload);
  if (Array.isArray(data)) return data;

  if (data && typeof data === 'object') {
    const maybeItems = (data as { shifts?: CourierShift[]; items?: CourierShift[] })
      .shifts ?? (data as { items?: CourierShift[] }).items;
    return maybeItems ?? [];
  }

  return [];
}

export async function getCourierShiftDetail(params: {
  shiftId: string | number;
  courierId: string | number;
}) {
  const searchParams = new URLSearchParams({
    courier_id: String(params.courierId),
  });

  const payload = await request<ApiEnvelope<CourierShift>>(
    `/api/businesses/reports/courier-shifts/${params.shiftId}?${searchParams.toString()}`,
  );

  return unwrapData(payload);
}

export async function getCourierShiftDocuments(params: {
  courierId?: string | number;
  shiftId?: string | number;
  page?: number;
  limit?: number;
} = {}) {
  const searchParams = new URLSearchParams();
  if (params.courierId) searchParams.set('courier_id', String(params.courierId));
  if (params.shiftId) searchParams.set('shift_id', String(params.shiftId));
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));

  const suffix = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const payload = await request<ApiEnvelope<CourierShiftDocumentsData>>(
    `/api/businesses/reports/courier-shift-documents${suffix}`,
  );

  const data = unwrapData(payload);
  return {
    documents: data?.documents ?? [],
    pagination: data?.pagination,
  };
}

export async function getCourierShiftDocument(documentId: string | number) {
  const payload = await request<ApiEnvelope<{ document?: CourierShiftDocument }>>(
    `/api/businesses/reports/courier-shift-documents/${documentId}`,
  );

  return unwrapData(payload)?.document ?? null;
}
