export const queryKeys = {
  packerBusinesses: () => ['packer-businesses'] as const,
  /** Все списки заказов (для invalidate). */
  ordersAll: () => ['orders'] as const,
  orders: (page: number, dateFrom: string) => ['orders', page, dateFrom] as const,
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
