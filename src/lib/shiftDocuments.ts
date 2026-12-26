import { formatMoney, toNumber } from './format';
import type { CourierShiftDocumentTotals } from '../types/api';

export function shiftDocumentUrl(documentId: string | number) {
  return `/couriers/shift-documents/${documentId}`;
}

/** Итог взаимозачёта: offset = наличные − выплата курьеру. */
export function describeShiftDocumentOffset(totals?: CourierShiftDocumentTotals | null) {
  const offset = toNumber(
    totals?.offset,
    toNumber(totals?.cash_amount) - toNumber(totals?.payout_total),
  );
  const toDeposit = toNumber(totals?.courier_to_deposit, Math.max(offset, 0));
  const toPay = toNumber(totals?.company_to_pay, Math.max(-offset, 0));

  if (toDeposit > 0) {
    return { tone: 'deposit' as const, text: `Курьер сдаёт в кассу ${formatMoney(toDeposit)}` };
  }
  if (toPay > 0) {
    return { tone: 'pay' as const, text: `Касса доплачивает курьеру ${formatMoney(toPay)}` };
  }
  return { tone: 'zero' as const, text: `Взаимозачёт ${formatMoney(0)}` };
}
