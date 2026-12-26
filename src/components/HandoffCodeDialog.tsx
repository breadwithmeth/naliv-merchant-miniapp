import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createHandoffCode } from '../api/orders';
import { formatTime, safeText } from '../lib/format';
import type { HandoffCodeData, OrderCourier } from '../types/api';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { StatusBadge } from './StatusBadge';

type IssuedCode = HandoffCodeData & {
  /** Момент истечения по локальным часам (ttl_seconds от момента получения ответа). */
  expiresAtMs: number;
};

function resolveExpiry(data: HandoffCodeData) {
  if (Number.isFinite(data.ttl_seconds) && data.ttl_seconds > 0) {
    return Date.now() + data.ttl_seconds * 1000;
  }
  const parsed = Date.parse(data.expires_at);
  return Number.isFinite(parsed) ? parsed : Date.now() + 5 * 60_000;
}

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Код передачи заказа курьеру. Курьер вводит его у себя в приложении —
 * после этого сервер сам переводит заказ в статус 21 «Передан курьеру».
 * На телефоне открывается на весь экран, чтобы цифры было видно издалека.
 */
export function HandoffCodeDialog({
  open,
  orderId,
  orderStatus,
  statusLabel,
  summary,
  courier,
  onClose,
}: {
  open: boolean;
  orderId: string;
  orderStatus: number;
  statusLabel?: string | null;
  /** Короткая сводка под номером: сумма, позиции. */
  summary?: string;
  courier?: OrderCourier | null;
  onClose: () => void;
}) {
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const codeMutation = useMutation({
    mutationFn: () => createHandoffCode(orderId),
    onSuccess: (data) => {
      setIssued({ ...data, expiresAtMs: resolveExpiry(data) });
      setNow(Date.now());
    },
  });

  const handedOver = orderStatus !== 2;
  const remainingMs = issued ? issued.expiresAtMs - now : 0;
  const expired = Boolean(issued) && remainingMs <= 0;
  const { mutate, isPending, isError } = codeMutation;

  // При первом открытии запрашиваем код. Повторное открытие показывает уже
  // выданный код; истёкший или неудачный — заменяется только по кнопке «Новый код».
  useEffect(() => {
    if (!open || handedOver || isPending || isError || issued) return;
    mutate();
  }, [handedOver, isError, isPending, issued, mutate, open]);

  useEffect(() => {
    if (!open || !issued) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [issued, open]);

  const requestNewCode = () => {
    codeMutation.reset();
    mutate();
  };

  const canRequestNew = !handedOver && (expired || codeMutation.isError);
  const digits = issued ? issued.code.split('') : ['', '', '', ''];
  const courierName = courier ? safeText(courier.name || courier.login, '') : '';

  return (
    <Dialog
      open={open}
      fullScreen
      title="Выдача курьеру"
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2 sm:items-end">
          {!handedOver ? (
            <p className="text-center text-small text-fg-2 sm:text-right">
              Экран обновится сам, когда курьер введёт код
            </p>
          ) : null}
          {handedOver ? (
            <Button size="lg" className="w-full sm:w-auto" onClick={onClose}>
              Готово
            </Button>
          ) : canRequestNew ? (
            <Button
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
              onClick={requestNewCode}
              disabled={codeMutation.isPending}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Новый код
            </Button>
          ) : (
            <Button variant="secondary" size="lg" className="w-full sm:w-auto" onClick={onClose}>
              Закрыть
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        <p className="num font-display text-order font-medium">№ {orderId}</p>
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={orderStatus} label={statusLabel} />
          {summary ? <span className="num text-small text-fg-2">{summary}</span> : null}
        </div>
      </div>

      {handedOver ? (
        <div className="mt-6 flex flex-col items-center gap-3 border-t-2 border-ok py-8 text-center">
          <CheckCircle2 className="h-10 w-10 text-ok" strokeWidth={1.5} aria-hidden="true" />
          <p className="font-display text-[28px] font-medium leading-tight">
            {orderStatus === 21 ? 'Заказ передан курьеру' : 'Статус заказа изменился'}
          </p>
          <p className="text-body text-fg-2">Код больше не нужен.</p>
        </div>
      ) : (
        <section className="mt-6 border-t-2 border-accent pt-3">
          <h3 className="label-text">Код для курьера</h3>
          {codeMutation.isError ? (
            <div role="alert" className="mt-3 rounded-md bg-bad-bg px-3 py-3 text-bad">
              <p className="font-semibold">Не удалось получить код</p>
              <p className="mt-1 text-small">{codeMutation.error.message}</p>
            </div>
          ) : (
            <>
              <div
                role="img"
                aria-label={
                  issued && !codeMutation.isPending
                    ? `Код ${digits.join(' ')}`
                    : 'Получаем код'
                }
                aria-busy={!issued || codeMutation.isPending}
                className="mt-3 grid gap-2.5"
                style={{ gridTemplateColumns: `repeat(${Math.max(digits.length, 1)}, minmax(0, 1fr))` }}
              >
                {digits.map((digit, index) => (
                  <span
                    key={index}
                    className={
                      !issued || codeMutation.isPending
                        ? 'skeleton h-24 rounded-lg'
                        : `num flex h-24 items-center justify-center rounded-lg border border-line bg-surface-1 font-display text-[64px] font-medium leading-none ${
                            expired ? 'text-fg-2 line-through' : ''
                          }`
                    }
                  >
                    {issued && !codeMutation.isPending ? digit : ''}
                  </span>
                ))}
              </div>
              <p className="num mt-3 text-body text-fg-2">
                {!issued || codeMutation.isPending ? (
                  'Получаем код…'
                ) : expired ? (
                  <span className="font-medium text-bad">Код истёк — получите новый.</span>
                ) : (
                  <>
                    Курьер вводит этот код у себя в приложении. Код действует до{' '}
                    {formatTime(issued.expiresAtMs)}
                    <span className="text-fg"> · ещё {formatCountdown(remainingMs)}</span>
                  </>
                )}
              </p>
            </>
          )}
        </section>
      )}

      {courierName ? (
        <section className="mt-6 border-t border-line pt-3">
          <h3 className="label-text">Курьер</h3>
          <p className="mt-1 text-[17px] font-semibold">{courierName}</p>
        </section>
      ) : null}
    </Dialog>
  );
}
