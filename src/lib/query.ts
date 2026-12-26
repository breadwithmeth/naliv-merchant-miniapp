export const queryKeys = {
  orders: (page: number) => ['orders', page] as const,
  orderCounters: () => ['orders', 'counters'] as const,
  order: (orderId: string | number) => ['order', String(orderId)] as const,
  courierLocations: (orderId?: string | number) =>
    ['courier-locations', orderId ? String(orderId) : 'all'] as const,
  courierReports: (start: string, end: string, timeZone?: string) =>
    ['courier-reports', start, end, timeZone ?? 'UTC'] as const,
  courierShifts: (courierId?: string | number) =>
    ['courier-shifts', courierId ? String(courierId) : 'all'] as const,
  courierShift: (shiftId: string | number, courierId: string | number) =>
    ['courier-shift', String(shiftId), String(courierId)] as const,
  courierShiftDocuments: (shiftId?: string | number, courierId?: string | number) =>
    [
      'courier-shift-documents',
      shiftId ? String(shiftId) : 'all',
      courierId ? String(courierId) : 'all',
    ] as const,
  courierShiftDocument: (documentId: string | number) =>
    ['courier-shift-document', String(documentId)] as const,
};
