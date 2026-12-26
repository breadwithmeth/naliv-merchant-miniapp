import { useQuery } from '@tanstack/react-query';
import { FileText, Printer, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getCourierShiftDocument } from '../api/couriers';
import { Button } from '../components/Button';
import { DateTimeValue } from '../components/DateTimeValue';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { MoneyValue } from '../components/MoneyValue';
import { StatusBadge } from '../components/StatusBadge';
import { safeText, toNumber } from '../lib/format';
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
    <div className="print-document space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="page-title text-ink">
            {safeText(doc.title, `Документ смены № ${doc.document_id}`)}
          </h1>
          <div className="mt-2 space-y-1 text-sm text-muted">
            <p>Магазин: {safeText(doc.business?.name, 'Не указан')}</p>
            <p>
              Курьер:{' '}
              {safeText(
                doc.courier?.name,
                doc.courier?.courier_id ? `ID ${doc.courier.courier_id}` : 'Не указан',
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button
            variant="secondary"
            onClick={() => window.print()}
            icon={<Printer className="h-4 w-4" />}
          >
            Печать
          </Button>
          <Button
            variant="secondary"
            onClick={() => void documentQuery.refetch()}
            icon={<RefreshCw className="h-4 w-4" />}
          >
            Обновить
          </Button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info label="Смена" value={doc.shift_id ? `#${doc.shift_id}` : 'Не указана'} />
        <Info label="Начало смены" value={<DateTimeValue value={doc.shift_started_at} />} />
        <Info label="Окончание смены" value={<DateTimeValue value={doc.shift_ended_at} />} />
        <Info label="Документ сформирован" value={<DateTimeValue value={doc.created_at} />} />
      </section>

      <section className="rounded-none border border-line bg-card p-4 shadow-none">
        <h2 className="section-title text-ink">Итоги</h2>
        <dl className="mt-3 divide-y divide-line text-sm">
          <TotalRow label="Заказов" value={toNumber(totals.orders_count)} />
          <TotalRow label="Доставлено" value={toNumber(totals.delivered_orders)} />
          <TotalRow label="Зачётные отмены" value={toNumber(totals.credited_cancellations)} />
          {autoClosed > 0 ? (
            <TotalRow label="Закрыто автоматически" value={autoClosed} />
          ) : null}
          <TotalRow label="Доставка курьеру" value={<MoneyValue value={totals.delivery_earnings} />} />
          <TotalRow label="Чаевые" value={<MoneyValue value={totals.tips_amount} />} />
          <TotalRow
            label="К выплате курьеру"
            value={<MoneyValue value={totals.payout_total} />}
            strong
          />
          <TotalRow
            label={`Наличные к сдаче (${toNumber(totals.cash_orders_count)} зак.)`}
            value={<MoneyValue value={totals.cash_amount} />}
            strong
          />
        </dl>
        <p
          className={
            result.tone === 'zero'
              ? 'mt-4 border border-line px-3 py-3 text-lg font-black text-ink'
              : 'mt-4 border border-accent px-3 py-3 text-lg font-black text-accent'
          }
        >
          {result.text}
        </p>
      </section>

      <section className="overflow-hidden rounded-none border border-line bg-card shadow-none">
        <div className="border-b border-line px-4 py-3">
          <h2 className="section-title text-ink">Заказы в документе</h2>
        </div>
        {orders.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-mutedSurface text-left label-text text-muted">
                <tr>
                  <th className="px-4 py-3">Заказ</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3">Оплата</th>
                  <th className="px-4 py-3 text-right">Доставка</th>
                  <th className="px-4 py-3 text-right">Чаевые</th>
                  <th className="px-4 py-3 text-right">К выплате</th>
                  <th className="px-4 py-3 text-right">Наличные</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((order) => (
                  <DocumentOrderRow key={order.order_id} order={order} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-5 text-sm text-muted">
            Завершённых заказов этого магазина в документе нет.
          </p>
        )}
      </section>

      {pendingOrders.length ? (
        <section className="rounded-none border border-line bg-card p-4 shadow-none">
          <h2 className="section-title text-ink">В пути на момент закрытия</h2>
          <p className="mt-1 text-sm text-muted">
            Суммы по этим заказам войдут в дополнительный документ после их завершения.
          </p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {pendingOrders.map((order) => (
              <li
                key={order.order_id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <Link
                  to={`/orders/${order.order_id}`}
                  className="font-semibold text-ink underline-offset-4 hover:underline"
                >
                  #{order.order_id}
                </Link>
                <span className="text-muted">{safeText(order.status_name, 'В пути')}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {relatedDocuments.length ? (
        <section className="rounded-none border border-line bg-card p-4 shadow-none">
          <h2 className="section-title text-ink">Другие документы смены</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {relatedDocuments.map((related) => (
              <li
                key={related.document_id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <Link
                  to={shiftDocumentUrl(related.document_id)}
                  className="font-semibold text-ink underline-offset-4 hover:underline"
                >
                  {safeText(related.title, `Документ № ${related.document_id}`)}
                </Link>
                <span className="text-muted">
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

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-none border border-line bg-card p-4 shadow-none">
      <p className="label-text text-muted">{label}</p>
      <p className="mt-2 text-lg font-bold leading-tight text-ink">{value}</p>
    </div>
  );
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
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className={strong ? 'font-bold text-ink' : 'text-muted'}>{label}</dt>
      <dd className={strong ? 'font-black text-ink tabular-nums' : 'font-semibold text-ink tabular-nums'}>
        {value}
      </dd>
    </div>
  );
}

function DocumentOrderRow({ order }: { order: CourierShiftDocumentOrder }) {
  return (
    <tr className={order.auto_closed ? 'bg-accent/10 align-top' : 'align-top'}>
      <td className="px-4 py-3">
        <Link
          to={`/orders/${order.order_id}`}
          className="font-semibold text-ink underline-offset-4 hover:underline"
        >
          #{order.order_id}
        </Link>
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={order.status ?? undefined} label={order.status_name} />
        <p className="mt-1 text-xs text-muted">
          <DateTimeValue value={order.status_at} />
        </p>
        {order.auto_closed ? (
          <p className="mt-1 text-xs font-semibold text-accent">
            закрыт автоматически — курьеру не оплачивается
          </p>
        ) : null}
      </td>
      <td className="px-4 py-3">{safeText(order.payment_type, 'Не указан')}</td>
      <td className="px-4 py-3 text-right"><MoneyValue value={order.delivery_pay} /></td>
      <td className="px-4 py-3 text-right"><MoneyValue value={order.tips} /></td>
      <td className="px-4 py-3 text-right font-semibold"><MoneyValue value={order.payout} /></td>
      <td className="px-4 py-3 text-right">
        {order.is_cash ? <MoneyValue value={order.cash_amount} /> : <span className="text-muted">—</span>}
      </td>
    </tr>
  );
}
