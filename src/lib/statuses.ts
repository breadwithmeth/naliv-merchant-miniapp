export const STATUS_NAMES: Record<number, string> = {
  0: 'Новый заказ',
  1: 'Принят магазином',
  11: 'Просмотрен',
  12: 'Собирается',
  2: 'Готов к выдаче',
  21: 'Передан курьеру',
  3: 'Доставляется',
  31: 'Курьер рядом',
  4: 'Доставлен',
  5: 'Отменен',
  50: 'Отменен пользователем',
  51: 'Отменен магазином',
  52: 'Отменен: нет в наличии',
  53: 'Отменен: клиент младше 21 года',
  54: 'Отменен: клиент отказался',
  6: 'Ошибка платежа',
  60: 'Ожидает оплаты',
  61: 'Оплата в обработке',
  66: 'Не оплачен',
  67: 'Платеж отклонен',
  68: 'Системная ошибка оплаты',
  7: 'Возврат начат',
  71: 'Возврат завершен',
};

/**
 * Статусы, которые комплектовщик выставляет сам, и соответствующий путь
 * бизнес-API (PATCH /api/businesses/orders/:id/status/<path>).
 * 21 «Передан курьеру» сюда не входит: его ставит сервер, когда курьер
 * подтверждает 4-значный код выдачи.
 */
export const STATUS_TRANSITIONS: Record<number, string> = {
  1: 'accepted',
  11: 'seen',
  12: 'collecting',
  2: 'ready',
};

export const CANCEL_REASONS = [
  { status: 5, label: 'Другая причина' },
  { status: 50, label: 'Отменен пользователем' },
  { status: 51, label: 'Отменен магазином' },
  { status: 52, label: 'Нет в наличии' },
  { status: 53, label: 'Клиент младше 21 года' },
  { status: 54, label: 'Клиент отказался' },
];

export function getStatusName(status?: number | null, fallback?: string | null) {
  if (typeof status !== 'number') return fallback || 'Статус не указан';
  return fallback || STATUS_NAMES[status] || 'Статус не указан';
}

export function isPaymentBlockedStatus(status?: number | null) {
  return status === 0 || status === 66 || status === 6 || status === 67 || status === 68;
}

export function canCancelOrder(status?: number | null) {
  if (typeof status !== 'number') return false;
  return ![4, 5, 50, 51, 52, 53, 54, 66, 7, 71, 6, 67, 68].includes(status);
}

export function getNextAction(status?: number | null) {
  switch (status) {
    case 0:
      return { label: 'Принять заказ', nextStatus: 1 };
    case 1:
    case 11:
      return { label: 'Начать сборку', nextStatus: 12 };
    case 12:
      return { label: 'Готов к выдаче', nextStatus: 2 };
    default:
      return null;
  }
}

/** Заказ готов и ждёт курьера: можно выдать код передачи. */
/**
 * «Выдан без курьера»: заказ уходит не через курьера из приложения.
 * Бэкенд: POST .../orders/:id/handoff { reason } (docs/order-autopilot.md в бэкенде).
 */
export const HANDOFF_WITHOUT_COURIER_REASONS = [
  {
    reason: 'pickup',
    label: 'Клиент забрал сам',
    hint: 'Заказ сразу станет «Доставлен».',
  },
  {
    reason: 'own_delivery',
    label: 'Своя доставка или такси',
    hint: 'Заказ станет «В пути» и закроется как доставленный через 2 часа.',
  },
  {
    reason: 'client_refused',
    label: 'Клиент отказался',
    hint: 'Заказ будет отменён с причиной «Клиент отказался».',
  },
] as const;

export type HandoffWithoutCourierReason = (typeof HANDOFF_WITHOUT_COURIER_REASONS)[number]['reason'];

export function canHandoffWithoutCourier(status?: number | null, hasCourier?: boolean) {
  if (hasCourier) return false;
  return typeof status === 'number' && [0, 1, 11, 12, 2].includes(status);
}

export function canIssueHandoffCode(status?: number | null) {
  return status === 2;
}

export type StatusTone = 'fresh' | 'neutral' | 'ok' | 'muted' | 'bad' | 'warn';

/**
 * Тон бейджа статуса. Цвет — только дополнительный сигнал: название статуса
 * показывается всегда.
 */
export function getStatusTone(status?: number | null): StatusTone {
  switch (status) {
    case 0:
      return 'fresh';
    case 2:
      return 'ok';
    case 4:
      return 'muted';
    case 5:
    case 50:
    case 51:
    case 52:
    case 53:
    case 54:
    case 6:
    case 66:
    case 67:
    case 68:
      return 'bad';
    case 60:
    case 61:
    case 7:
    case 71:
      return 'warn';
    default:
      // 1, 11, 12, 21, 3, 31 и неизвестные
      return 'neutral';
  }
}
