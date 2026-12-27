import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ScanBarcode } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import {
  cancelOrder,
  handoffWithoutCourier,
  getOrderDetails,
  updateOrderItemAmount,
  updateOrderStatus,
} from '../api/orders';
import { BarcodeScannerDialog } from '../components/BarcodeScannerDialog';
import { Button } from '../components/Button';
import { CancelOrderDialog } from '../components/CancelOrderDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { DateTimeValue } from '../components/DateTimeValue';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { HandoffCodeDialog } from '../components/HandoffCodeDialog';
import { HandoffWithoutCourierDialog } from '../components/HandoffWithoutCourierDialog';
import { Kpi } from '../components/Kpi';
import { LoadingState } from '../components/LoadingState';
import { MoneyValue } from '../components/MoneyValue';
import { OrderItemsTable } from '../components/OrderItemsTable';
import { OverflowMenu } from '../components/OverflowMenu';
import { QuantityEditDialog } from '../components/QuantityEditDialog';
import { Section } from '../components/Section';
import { StatusBadge } from '../components/StatusBadge';
import {
  buildAddressText,
  elapsedSince,
  formatDateTime,
  formatDuration,
  formatMoney,
  formatTime,
  meaningfulText,
  safeText,
  toInt,
  toNumber,
} from '../lib/format';
import { getOrderServiceFee, getOrderTotalWithServiceFee } from '../lib/orderTotals';
import { queryKeys } from '../lib/query';
import {
  canCancelOrder,
  canHandoffWithoutCourier,
  HANDOFF_WITHOUT_COURIER_REASONS,
  type HandoffWithoutCourierReason,
  canIssueHandoffCode,
  getNextAction,
  isPaymentBlockedStatus,
} from '../lib/statuses';
import { useRealtimeConnected } from '../store/realtime';
import { useToastStore } from '../store/toasts';
import type { OrderItem } from '../types/api';

/** «Готов к выдаче» доступен через минуту после начала сборки. */
const READY_AFTER_COLLECTING_MS = 60_000;

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const [manualBarcode, setManualBarcode] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [quantityItem, setQuantityItem] = useState<OrderItem | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [noCourierOpen, setNoCourierOpen] = useState(false);
  /** До какого момента сервер просил подождать со сменой статуса (409 + retry_after). */
  const [retryUntil, setRetryUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const autoSeenRef = useRef<string | null>(null);
  const realtimeConnected = useRealtimeConnected();

  const detailsQuery = useQuery({
    queryKey: queryKeys.order(orderId ?? ''),
    queryFn: () => getOrderDetails(orderId!),
    enabled: Boolean(orderId),
    // Изменения статуса приходят по SSE; опрос — страховка.
    refetchInterval: realtimeConnected ? 30_000 : 5_000,
  });

  const order = detailsQuery.data?.order;
  const business = detailsQuery.data?.business;
  const status = toInt(order?.current_status?.status, -1);
  const items = useMemo(() => order?.items ?? [], [order?.items]);
  const canEditAmount = status === 1 || status === 11;
  const nextAction = getNextAction(status);
  const processingBlocked = status !== 0 && isPaymentBlockedStatus(status);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Новый статус — прежнее «подождите» больше не относится к делу.
  useEffect(() => {
    setRetryUntil(null);
  }, [status]);

  const invalidateOrder = () => {
    if (orderId) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.order(orderId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ordersAll() });
    }
  };

  /**
   * Ошибки сервера показываем как есть: 409 приходит с русским сообщением
   * (статус назад, неоплаченный заказ, «Готов» раньше минимального времени).
   * Для смены статуса «слишком рано» (retry_after_seconds) показываем
   * обратный отсчёт в подсказке под кнопкой вместо всплывающей ошибки.
   */
  const showMutationError = (title: string, error: Error, countdownInHint = false) => {
    if (error instanceof ApiError && error.status === 409) {
      if (countdownInHint && error.retryAfterSeconds) {
        setRetryUntil(Date.now() + error.retryAfterSeconds * 1000);
      } else {
        showToast({
          type: error.retryAfterSeconds ? 'info' : 'error',
          title: error.retryAfterSeconds ? 'Слишком рано' : title,
          message: error.message,
        });
      }
      // Сервер отказал — значит, у нас мог быть устаревший статус.
      invalidateOrder();
      return;
    }

    showToast({ type: 'error', title, message: error.message });
  };

  const statusMutation = useMutation({
    mutationFn: (nextStatus: number) => updateOrderStatus(orderId!, nextStatus),
    onSuccess: () => {
      showToast({ type: 'success', title: 'Статус заказа обновлен' });
      invalidateOrder();
      setConfirmOpen(false);
    },
    onError: (error) => {
      setConfirmOpen(false);
      showMutationError('Не удалось обновить статус', error, true);
    },
  });

  const quantityMutation = useMutation({
    mutationFn: (params: { item: OrderItem; amount: number }) =>
      updateOrderItemAmount({
        orderId: orderId!,
        itemRelationId: params.item.relation_id!,
        amount: params.amount,
      }),
    onSuccess: () => {
      showToast({ type: 'success', title: 'Количество обновлено' });
      setQuantityItem(null);
      invalidateOrder();
    },
    onError: (error) => {
      showMutationError('Не удалось изменить количество', error);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (cancelStatus: number) => cancelOrder(orderId!, cancelStatus),
    onSuccess: () => {
      showToast({ type: 'success', title: 'Заказ отменен' });
      setCancelOpen(false);
      invalidateOrder();
    },
    onError: (error) => {
      showMutationError('Не удалось отменить заказ', error);
    },
  });

  const noCourierMutation = useMutation({
    mutationFn: (reason: HandoffWithoutCourierReason) => handoffWithoutCourier(orderId!, reason),
    onSuccess: (_data, reason) => {
      const label = HANDOFF_WITHOUT_COURIER_REASONS.find((item) => item.reason === reason)?.label;
      showToast({ type: 'success', title: 'Заказ закрыт без курьера', message: label });
      setNoCourierOpen(false);
      invalidateOrder();
    },
    onError: (error) => {
      showMutationError('Не удалось отметить выдачу', error);
    },
  });

  useEffect(() => {
    if (!orderId || status !== 1 || autoSeenRef.current === orderId) return;

    autoSeenRef.current = orderId;
    void updateOrderStatus(orderId, 11)
      .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.order(orderId) }))
      .catch(() => undefined);
  }, [orderId, queryClient, status]);

  const openQuantityEditor = useCallback(
    (item: OrderItem) => {
      if (!canEditAmount) {
        showToast({
          type: 'error',
          title: 'Количество сейчас нельзя изменить',
          message: 'Изменение доступно только при статусах “Принят” или “Просмотрен”.',
        });
        return;
      }

      setQuantityItem(item);
    },
    [canEditAmount, showToast],
  );

  const findItemByBarcode = useCallback(
    (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) return;

      const item = items.find((candidate) => {
        const barcodes = (candidate.barcode ?? '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean);
        return barcodes.includes(trimmed) || candidate.name?.trim() === trimmed;
      });

      if (!item) {
        showToast({
          type: 'error',
          title: 'Товар не найден',
          message: `Штрихкод ${trimmed} отсутствует в заказе.`,
        });
        return;
      }

      setScannerOpen(false);
      openQuantityEditor(item);
    },
    [items, openQuantityEditor, showToast],
  );

  /** Момент, раньше которого «Готов к выдаче» ставить нельзя (по времени начала сборки). */
  const readyAllowedAt = useMemo(() => {
    if (status !== 12 || nextAction?.nextStatus !== 2) return null;
    const timestamp = order?.current_status?.timestamp;
    if (!timestamp) return null;
    const statusTime = new Date(timestamp).getTime();
    return Number.isNaN(statusTime) ? null : statusTime + READY_AFTER_COLLECTING_MS;
  }, [nextAction?.nextStatus, order?.current_status?.timestamp, status]);

  const handleStatusConfirm = () => {
    if (!nextAction) return;

    if (processingBlocked) {
      showToast({
        type: 'error',
        title: 'Заказ заблокирован для обработки',
        message: 'Проверьте оплату или текущий статус заказа.',
      });
      setConfirmOpen(false);
      return;
    }

    if (readyAllowedAt && Date.now() < readyAllowedAt) {
      // Подсказка под кнопкой покажет обратный отсчёт.
      setRetryUntil(readyAllowedAt);
      setConfirmOpen(false);
      return;
    }

    statusMutation.mutate(nextAction.nextStatus);
  };

  const submitBarcode = () => {
    findItemByBarcode(manualBarcode);
    setManualBarcode('');
  };

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/', { replace: true });
  };

  const canCancel = canCancelOrder(status);
  // Заказ с курьером закрывает курьер; бэкенд это тоже проверяет (409).
  const canNoCourier = canHandoffWithoutCourier(status, Boolean(order?.courier));
  const showHandoff = canIssueHandoffCode(status) || handoffOpen;
  const secondaryActions = [
    {
      label: 'Обновить данные',
      onSelect: () => void detailsQuery.refetch(),
    },
    {
      label: 'Курьер на карте',
      onSelect: () => navigate(`/orders/${orderId}/locations`),
    },
    {
      label: 'Выдан без курьера…',
      onSelect: () => setNoCourierOpen(true),
      hidden: !canNoCourier,
    },
    {
      label: 'Отменить заказ…',
      onSelect: () => setCancelOpen(true),
      tone: 'bad' as const,
      hidden: !canCancel,
    },
  ];

  const header = (
    <>
      {/* Телефон: своя шапка вместо общей */}
      <header className="sticky top-0 z-30 -mx-4 flex items-center justify-between border-b border-line bg-bg px-2 pb-2 pt-[calc(8px+var(--app-top-inset))] md:hidden">
        <button
          type="button"
          onClick={goBack}
          aria-label="Назад к заказам"
          className="flex h-touch w-touch items-center justify-center rounded-lg"
        >
          <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
        </button>
        <span className="text-body font-medium">Заказ</span>
        <OverflowMenu
          label="Ещё: обновить, курьер на карте, выдан без курьера, отменить заказ"
          items={order ? secondaryActions : secondaryActions.slice(0, 1)}
        />
      </header>
      <ConnectionBanner className="-mx-4 md:hidden" />

      {/* От 768: ссылка назад и второстепенные действия в строку */}
      <div className="mb-6 hidden items-center justify-between gap-4 md:flex">
        <Link
          to="/"
          className="inline-flex h-touch items-center gap-1 text-body font-medium text-fg-2 hover:text-fg"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          Заказы
        </Link>
        {order ? (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => void detailsQuery.refetch()}>
              Обновить
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate(`/orders/${orderId}/locations`)}
            >
              Курьер на карте
            </Button>
            {canNoCourier ? (
              <Button variant="secondary" onClick={() => setNoCourierOpen(true)}>
                Выдан без курьера…
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                Отменить заказ…
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );

  if (detailsQuery.isLoading) {
    return (
      <>
        {header}
        <LoadingState label="Загрузка заказа" />
      </>
    );
  }

  if (detailsQuery.isError && !order) {
    return (
      <>
        {header}
        <ErrorState
          message={detailsQuery.error.message}
          onRetry={() => void detailsQuery.refetch()}
        />
      </>
    );
  }

  if (!order) {
    return (
      <>
        {header}
        <EmptyState title="Заказ не найден" message="Сервер вернул пустые данные." />
      </>
    );
  }

  const costSummary = order.cost_summary;
  const serviceFee = getOrderServiceFee(order);
  const totalWithServiceFee = getOrderTotalWithServiceFee(order);
  const createdAt = order.created_at ?? order.log_timestamp;
  const meta = [formatTime(createdAt), meaningfulText(order.user?.name), meaningfulText(order.payment_type?.name)]
    .filter(Boolean)
    .join(' · ');
  const inStatusMs = elapsedSince(order.current_status?.timestamp, now);
  const addressComment = order.delivery_address?.details?.comment?.trim();
  const orderComment = order.extra?.trim();

  // Нижняя панель: одно главное действие и подсказка.
  const waitUntil = Math.max(retryUntil ?? 0, readyAllowedAt ?? 0);
  const waiting = waitUntil > now;
  const primary = nextAction
    ? {
        label: nextAction.label,
        onClick: () => setConfirmOpen(true),
        disabled: statusMutation.isPending || waiting,
      }
    : showHandoff
      ? { label: 'Код для курьера', onClick: () => setHandoffOpen(true), disabled: false }
      : null;

  let hint: ReactNode = null;
  if (primary) {
    if (processingBlocked) {
      hint = <span className="text-bad">Заказ заблокирован: проверьте оплату или статус.</span>;
    } else if (waiting) {
      hint = (
        <span className="num">
          {retryUntil && retryUntil >= (readyAllowedAt ?? 0)
            ? 'Слишком рано'
            : '«Готов к выдаче»'}{' '}
          — можно через {formatCountdown(waitUntil - now)}
        </span>
      );
    } else if (status === 1 || status === 11) {
      hint = '«Готов к выдаче» — через 1 мин после начала сборки';
    } else if (!nextAction && showHandoff) {
      hint = 'Курьер вводит код у себя в приложении';
    }
  }

  return (
    <div className={primary ? 'pb-[calc(128px+var(--app-bottom-inset))]' : 'pb-8'}>
      {header}

      <div className="pt-4 md:pt-0">
        <h1 className="num font-display text-order font-medium md:text-[56px] md:leading-none">
          № {toInt(order.order_id)}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <StatusBadge status={status} label={order.current_status?.status_name} />
          {meta ? <span className="num text-small text-fg-2">{meta}</span> : null}
        </div>
      </div>

      {processingBlocked ? (
        <p role="status" className="mt-4 rounded-md bg-bad-bg px-3 py-2.5 text-sm text-bad">
          Заказ недоступен для обработки из-за текущего платежного или ошибочного статуса.
        </p>
      ) : null}

      <div className="mt-4 grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 md:mt-8 md:max-w-3xl md:grid-cols-3 md:gap-6">
        <Kpi size="sm" label="К оплате" value={<MoneyValue value={totalWithServiceFee} />} />
        <Kpi size="sm" label="Позиций" value={items.length} />
        <Kpi
          size="sm"
          label="В статусе"
          value={
            inStatusMs === null
              ? '—'
              : inStatusMs < 60_000
                ? '0 мин'
                : formatDuration(inStatusMs).replace(/ \d+ мин$/, '')
          }
        />
      </div>

      <form
        className="mt-4 md:mt-8 md:max-w-xl"
        onSubmit={(event) => {
          event.preventDefault();
          submitBarcode();
        }}
      >
        <label htmlFor="scan" className="label-text mb-1.5 block">
          Сканировать товар
        </label>
        <div className="flex gap-2">
          <input
            id="scan"
            value={manualBarcode}
            onChange={(event) => setManualBarcode(event.target.value)}
            className="field min-w-0 flex-1"
            placeholder="Штрихкод или название"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            aria-label="Сканировать камерой"
            className="flex h-field w-field shrink-0 items-center justify-center rounded-lg bg-fg text-bg focus-visible:outline-fg"
          >
            <ScanBarcode className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </form>

      {orderComment || addressComment ? (
        <div className="mt-4 space-y-2">
          {orderComment ? (
            <p className="rounded-md bg-warn-bg px-3 py-2.5 text-sm text-warn">
              <span className="font-semibold">К заказу:</span> {orderComment}
            </p>
          ) : null}
          {addressComment ? (
            <p className="rounded-md bg-warn-bg px-3 py-2.5 text-sm text-warn">
              <span className="font-semibold">К адресу:</span> {addressComment}
            </p>
          ) : null}
        </div>
      ) : null}

      <Section
        className="mt-6"
        title="Товары"
        aside={canEditAmount ? <span className="label-text">Можно уменьшить</span> : null}
      >
        <OrderItemsTable items={items} canEdit={canEditAmount} onEdit={openQuantityEditor} />
      </Section>

      <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-8">
        <Section title="Клиент и доставка">
          <dl className="space-y-3">
            <InfoRow label="Клиент" value={meaningfulText(order.user?.name) || null} />
            <InfoRow
              label="Курьер"
              value={
                order.courier
                  ? safeText(order.courier.name || order.courier.login)
                  : 'Не назначен'
              }
            />
            <InfoRow label="Адрес" value={buildAddressText(order.delivery_address)} />
            {order.delivery_date ? (
              <InfoRow label="Дата доставки" value={formatDateTime(order.delivery_date)} />
            ) : null}
          </dl>
        </Section>

        <Section title="Оплата и магазин">
          <dl className="space-y-3">
            <InfoRow label="Тип оплаты" value={safeText(order.payment_type?.name, 'Не указан')} />
            <InfoRow label="Магазин" value={business?.name} />
            <InfoRow label="Адрес магазина" value={business?.address} />
            <InfoRow label="Создан" value={createdAt ? formatDateTime(createdAt) : null} />
          </dl>
        </Section>

        <Section title="Финансы">
          <dl className="space-y-2 text-body">
            <MoneyRow label="Товары" value={costSummary?.items_total ?? order.cost} />
            <MoneyRow
              label="Доставка"
              value={costSummary?.delivery_price ?? order.delivery_price}
            />
            <MoneyRow label="Сервисный сбор" value={serviceFee} />
            <MoneyRow label="Бонусы" value={costSummary?.bonus_used ?? order.bonus} />
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
              <dt className="font-semibold">Итого</dt>
              <dd className="num font-display text-money font-medium">
                <MoneyValue value={toNumber(totalWithServiceFee)} />
              </dd>
            </div>
          </dl>
        </Section>
      </div>

      <Section className="mt-8" title="История статусов">
        {order.status_history?.length ? (
          <ol>
            {order.status_history.map((entry, index) => (
              <li
                key={`${entry.status_id ?? entry.status}-${entry.timestamp}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2.5 last:border-b-0"
              >
                <StatusBadge status={toInt(entry.status, -1)} label={entry.status_name} />
                <span className="text-small text-fg-2">
                  <DateTimeValue value={entry.timestamp} />
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-small text-fg-2">История статусов не передана.</p>
        )}
      </Section>

      {primary ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface-1 pb-[var(--app-bottom-inset)] pl-[var(--app-left-inset)] pr-[var(--app-right-inset)]">
          <div className="mx-auto flex max-w-content flex-col gap-2 px-4 pb-4 pt-3 md:flex-row-reverse md:items-center md:justify-between md:px-8 md:py-3">
            <Button
              size="lg"
              className="w-full md:w-auto md:min-w-[280px]"
              onClick={primary.onClick}
              disabled={primary.disabled}
            >
              {primary.label}
            </Button>
            {hint ? (
              <p className="text-center text-xs text-fg-2 md:text-left md:text-small">
                {hint}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title="Изменить статус заказа"
        message={`Выполнить действие “${nextAction?.label ?? ''}”?`}
        confirmLabel={nextAction?.label}
        busy={statusMutation.isPending}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleStatusConfirm}
      />

      {orderId ? (
        <HandoffCodeDialog
          key={orderId}
          open={handoffOpen}
          orderId={orderId}
          orderStatus={status}
          statusLabel={order.current_status?.status_name}
          summary={[
            totalWithServiceFee ? formatMoney(totalWithServiceFee) : '',
            items.length ? `позиций: ${items.length}` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
          courier={order.courier ?? null}
          onClose={() => setHandoffOpen(false)}
        />
      ) : null}

      <HandoffWithoutCourierDialog
        open={noCourierOpen}
        busy={noCourierMutation.isPending}
        onClose={() => setNoCourierOpen(false)}
        onConfirm={(reason) => noCourierMutation.mutate(reason)}
      />

      <CancelOrderDialog
        open={cancelOpen}
        busy={cancelMutation.isPending}
        onClose={() => setCancelOpen(false)}
        onCancel={(cancelStatus) => cancelMutation.mutate(cancelStatus)}
      />

      <QuantityEditDialog
        open={Boolean(quantityItem)}
        item={quantityItem}
        busy={quantityMutation.isPending}
        onClose={() => setQuantityItem(null)}
        onSave={(amount) => {
          if (quantityItem) quantityMutation.mutate({ item: quantityItem, amount });
        }}
      />

      <BarcodeScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={findItemByBarcode}
      />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return null;
  return (
    <div>
      <dt className="text-small text-fg-2">{label}</dt>
      <dd className="mt-0.5 break-words text-body">{text}</dd>
    </div>
  );
}

function MoneyRow({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-fg-2">{label}</dt>
      <dd>
        <MoneyValue value={toNumber(value)} />
      </dd>
    </div>
  );
}
