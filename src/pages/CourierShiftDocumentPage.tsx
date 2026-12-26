import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, FileText, Printer, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getCourierShiftDocument } from '../api/couriers';
import { Button } from '../components/Button';
import { DateTimeValue } from '../components/DateTimeValue';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Kpi } from '../components/Kpi';
import { LoadingState } from '../components/LoadingState';
import { MoneyValue } from '../components/MoneyValue';
import { ScrollShadow } from '../components/ScrollShadow';
import { StatusBadge } from '../components/StatusBadge';
import { formatTime, safeText, toNumber } from '../lib/format';
import { queryKeys } from '../lib/query';
import { describeShiftDocumentOffset, shiftDocumentUrl } from '../lib/shiftDocuments';
import type { CourierShiftDocumentOrder } from '../types/api';

export function CourierShiftDocumentPage() {
  const { documentId } = useParams();

  const documentQuery = useQuery({
    queryKey: queryKeys.courierShiftDocument(documentId ?? ''),
    queryFn: () => getCourierShiftDocument(documentId!),
    enabled: Boolean(documentId),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 2,
  });

  if (documentQuery.isLoading) return <LoadingState label="Загрузка документа" />;

  if (documentQuery.isError) {
    if (documentQuery.error instanceof ApiError && documentQuery.error.status === 404) {
      return (
        <EmptyState
          title="Документ не найден"
          message="В документе нет заказов этого магазина или он не существует."
          icon={<FileText className="h-6 w-6" />}
        />
      );
    }
    return (
      <ErrorState
        message={documentQuery.error.message}
        onRetry={() => void documentQuery.refetch()}
      />
    );
  }

  const doc = documentQuery.data;
  if (!doc) return <EmptyState title="Документ не найден" />;

  const totals = doc.totals ?? {};
  const orders = doc.orders ?? [];
  const pendingOrders = doc.pending_orders ?? [];
  const relatedDocuments = doc.related_documents ?? [];
  const autoClosed = toNumber(totals.auto_closed_orders);
  const result = describeShiftDocumentOffset(totals);

  return (
    <div className="print-document">
      <Link
        to={doc.shift_id && doc.courier?.courier_id
          ? `/couriers/shifts/${doc.shift_id}?courier_id=${doc.courier.courier_id}`
          : '/couriers/shifts'}
        className="-ml-1 mb-2 inline-flex h-touch items-center gap-1 text-body font-medium text-fg-2 hover:text-fg print:hidden"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        Смена
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{safeText(doc.title, `Документ смены № ${doc.document_id}`)}</h1>
          <p className="mt-2 text-body text-fg-2">
            Магазин: {safeText(doc.business?.name, 'не указан')} · Курьер:{' '}
            {safeText(
              doc.courier?.name,
              doc.courier?.courier_id ? `ID ${doc.courier.courier_id}` : 'не указан',
            )}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button
            variant="secondary"
            onClick={() => window.print()}
            icon={<Printer className="h-4 w-4" aria-hidden="true" />}
          >
            Печать
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void documentQuery.refetch()}
            disabled={documentQuery.isFetching}
            aria-label="Обновить документ"
            icon={
              <RefreshCw
                className={documentQuery.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                aria-hidden="true"
              />
            }
          />
        </div>
      </div>

      <section className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-6">
        <Kpi size="sm" label="Смена" value={doc.shift_id ? `№ ${doc.shift_id}` : '—'} />
        <Kpi size="sm" label="Начало" value={formatTime(doc.shift_started_at) || '—'} note={formatDateOnly(doc.shift_started_at)} />
        <Kpi size="sm" label="Окончание" value={formatTime(doc.shift_ended_at) || '—'} note={formatDateOnly(doc.shift_ended_at)} />
        <Kpi size="sm" label="Сформирован" value={formatTime(doc.created_at) || '—'} note={formatDateOnly(doc.created_at)} />
      </section>

      <section className="mt-10 border-t border-line pt-3">
        <h2 className="label-text">Итоги</h2>
        <dl className="mt-1">
          <TotalRow label="Заказов" value={toNumber(totals.orders_count)} />
          <TotalRow label="Доставлено" value={toNumber(totals.delivered_orders)} />
          <TotalRow label="Зачётные отмены" value={toNumber(totals.credited_cancellations)} />
          {autoClosed > 0 ? <TotalRow label="Закрыто автоматически" value={autoClosed} /> : null}
          <TotalRow label="Доставка курьеру" value={<MoneyValue value={totals.delivery_earnings} />} />
          <TotalRow label="Чаевые" value={<MoneyValue value={totals.tips_amount} />} />
          <TotalRow label="К выплате курьеру" value={<MoneyValue value={totals.payout_total} />} strong />
          <TotalRow
            label={`Наличные к сдаче (${toNumber(totals.cash_orders_count)} зак.)`}
            value={<MoneyValue value={totals.cash_amount} />}
            strong
          />
        </dl>
        <p
          className={
            result.tone === 'zero'
              ? 'mt-4 rounded-lg border border-line px-4 py-3 text-body-l font-semibold'
              : 'mt-4 rounded-lg border border-accent bg-accent-bg px-4 py-3 text-body-l font-semibold text-accent-text'
          }
        >
          {result.text}
        </p>
      </section>

      <section className="mt-10 border-t border-line pt-3">
        <h2 className="label-text">Заказы в документе</h2>
        {orders.length ? (
          <ScrollShadow className="mt-1" label="Заказы в документе">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th scope="col">№</th>
                  <th scope="col">Статус</th>
                  <th scope="col">Оплата</th>
                  <th scope="col" className="!text-right">Доставка</th>
                  <th scope="col" className="!text-right">Чаевые</th>
                  <th scope="col" className="!text-right">К выплате</th>
                  <th scope="col" className="!text-right">Наличные</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <DocumentOrderRow key={order.order_id} order={order} />
                ))}
              </tbody>
            </table>
          </ScrollShadow>
        ) : (
          <p className="mt-2 text-small text-fg-2">Завершённых заказов этого магазина в документе нет.</p>
        )}
      </section>

      {pendingOrders.length ? (
        <section className="mt-10 border-t border-line pt-3">
          <h2 className="label-text">В пути на момент закрытия</h2>
          <p className="mt-1 text-small text-fg-2">
            Суммы по этим заказам войдут в дополнительный документ после их завершения.
          </p>
          <ul className="mt-1">
            {pendingOrders.map((order) => (
              <li
                key={order.order_id}
                className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-b-0"
              >
                <Link to={`/orders/${order.order_id}`} className="num font-semibold hover:underline">
                  № {order.order_id}
                </Link>
                <span className="text-small text-fg-2">{safeText(order.status_name, 'В пути')}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {relatedDocuments.length ? (
        <section className="mt-10 border-t border-line pt-3">
          <h2 className="label-text">Другие документы смены</h2>
          <ul className="mt-1">
            {relatedDocuments.map((related) => (
              <li
                key={related.document_id}
                className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-b-0"
              >
                <Link to={shiftDocumentUrl(related.document_id)} className="font-medium hover:underline">
                  {safeText(related.title, `Документ № ${related.document_id}`)}
                </Link>
                <span className="text-small text-fg-2">
                  <DateTimeValue value={related.created_at} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function formatDateOnly(value?: string | null) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date);
}

function TotalRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
      <dt className={strong ? 'font-semibold' : 'text-fg-2'}>{label}</dt>
      <dd className="num font-semibold">{value}</dd>
    </div>
  );
}

function DocumentOrderRow({ order }: { order: CourierShiftDocumentOrder }) {
  return (
    <tr className={order.auto_closed ? 'bg-accent-bg' : undefined}>
      <td className="whitespace-nowrap font-semibold">
        <Link to={`/orders/${order.order_id}`} className="hover:underline">
          {order.order_id}
        </Link>
      </td>
      <td>
        <StatusBadge status={order.status ?? undefined} label={order.status_name} />
        <p className="mt-1 text-small text-fg-2">
          <DateTimeValue value={order.status_at} />
        </p>
        {order.auto_closed ? (
          <p className="mt-1 text-small font-medium text-accent-text">
            закрыт автоматически — курьеру не оплачивается
          </p>
        ) : null}
      </td>
      <td className="whitespace-nowrap">{safeText(order.payment_type, '—')}</td>
      <td className="text-right"><MoneyValue value={order.delivery_pay} /></td>
      <td className="text-right"><MoneyValue value={order.tips} /></td>
      <td className="text-right font-semibold"><MoneyValue value={order.payout} /></td>
      <td className="text-right">
        {order.is_cash ? <MoneyValue value={order.cash_amount} /> : <span className="text-fg-2">—</span>}
      </td>
    </tr>
  );
}
