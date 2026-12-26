import { request, scopedPath, unwrapData } from './client';
import type {
  ApiEnvelope,
  CourierLocationsData,
  CourierReportData,
  CourierShift,
  CourierShiftDocument,
  CourierShiftDocumentsData,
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
  const payload = await request<ApiEnvelope<CourierShift>>(
    scopedPath(
      {
        packer: `/api/employee/packer/reports/courier-shifts/${params.shiftId}`,
        business: `/api/businesses/reports/courier-shifts/${params.shiftId}`,
      },
      { courier_id: params.courierId },
    ),
  );

  return unwrapData(payload);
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
