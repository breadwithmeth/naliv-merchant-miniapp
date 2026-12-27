import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getCourierShiftDetail, getCourierShiftDocuments } from '../api/couriers';
import { Button } from '../components/Button';
import { DateTimeValue } from '../components/DateTimeValue';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Kpi } from '../components/Kpi';
import { LoadingState } from '../components/LoadingState';
import { MoneyValue } from '../components/MoneyValue';
import { ScrollShadow } from '../components/ScrollShadow';
import { StatusBadge } from '../components/StatusBadge';
import { buildAddressText, formatTime, safeText, toInt, toNumber } from '../lib/format';
import {
  getOrderTotalWithServiceFee,
  getPaymentTotalWithServiceFee,
} from '../lib/orderTotals';
import { queryKeys } from '../lib/query';
import { shiftDocumentUrl } from '../lib/shiftDocuments';
import type { CourierReportOrder, CourierShiftDocumentSummary } from '../types/api';

export function CourierShiftDetailPage() {
  const { shiftId } = useParams();
  const [searchParams] = useSearchParams();
  const courierId = searchParams.get('courier_id') ?? '';

  const shiftQuery = useQuery({
    queryKey: queryKeys.courierShift(shiftId ?? '', courierId),
    queryFn: () => getCourierShiftDetail({ shiftId: shiftId!, courierId }),
    enabled: Boolean(shiftId && courierId),
  });

  if (!courierId) {
    return (
      <EmptyState
        title="Не указан курьер"
        message="Откройте смену из списка смен — для загрузки нужен ID курьера."
        icon={<AlertTriangle />}
      />
    );
  }

  if (shiftQuery.isLoading) return <LoadingState label="Загрузка смены" />;

  if (shiftQuery.isError) {
    return (
      <ErrorState
        message={shiftQuery.error.message}
        onRetry={() => void shiftQuery.refetch()}
      />
    );
  }

  const shift = shiftQuery.data;
  if (!shift) return <EmptyState title="Смена не найдена" />;

  const paymentTypes = shift.payment_types ?? [];
  const orders = shift.orders ?? [];
  // Отчёт по смене адресов не передаёт: пустую колонку не показываем.
  const showAddress = orders.some((order) => Boolean(order.delivery_address));
  const shiftTotal = orders.length
    ? orders.reduce((sum, order) => sum + getOrderTotalWithServiceFee(order), 0)
    : toNumber(shift.totals?.total_amount ?? shift.total_amount);

  return (
    <div>
      <Link
        to="/couriers/shifts"
        className="-ml-1 mb-2 inline-flex h-touch items-center gap-1 text-body font-medium text-fg-2 hover:text-fg"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        Смены
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">Смена № {String(shift.shift_id ?? shift.id ?? shiftId)}</h1>
          <p className="mt-2 text-body text-fg-2">
            Курьер: {safeText(shift.courier?.name ?? shift.courier?.login, `ID ${courierId}`)}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void shiftQuery.refetch()}
          disabled={shiftQuery.isFetching}
          aria-label="Обновить смену"
          icon={
            <RefreshCw
              className={shiftQuery.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
              aria-hidden="true"
            />
          }
        />
      </div>

      <section className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-6">
        <Kpi size="sm" label="Начало" value={formatTime(shift.started_at) || '—'} note={formatDateOnly(shift.started_at)} />
        <Kpi size="sm" label="Окончание" value={formatTime(shift.ended_at) || '—'} note={formatDateOnly(shift.ended_at)} />
        <Kpi size="sm" label="Заказы" value={toNumber(shift.totals?.orders_count ?? shift.orders_count)} />
        <Kpi size="sm" label="Сумма" value={<MoneyValue value={shiftTotal} />} />
      </section>

      {shiftId ? <ShiftDocumentsSection shiftId={shiftId} courierId={courierId} /> : null}

      <section className="mt-10 border-t border-line pt-3">
        <h2 className="label-text">Типы оплаты</h2>
        {paymentTypes.length ? (
          <dl className="mt-1">
            {paymentTypes.map((type) => (
              <div
                key={safeText(type.name)}
                className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 last:border-b-0"
              >
                <dt className="min-w-0">
                  <span className="font-medium">{safeText(type.name)}</span>
                  <span className="num ml-2 text-small text-fg-2">
                    заказов: {toNumber(type.orders)}
                  </span>
                </dt>
                <dd className="font-semibold">
                  <MoneyValue value={getPaymentTotalWithServiceFee(type)} />
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-small text-fg-2">Разрез по оплате не передан.</p>
        )}
      </section>

      <section className="mt-10 border-t border-line pt-3">
        <h2 className="label-text">Заказы смены</h2>
        {orders.length ? (
          <ScrollShadow className="mt-1" label="Заказы смены">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">№</th>
                  <th scope="col">Статус</th>
                  {showAddress ? <th scope="col">Адрес</th> : null}
                  <th scope="col">Оплата</th>
                  <th scope="col" className="!text-right">Сумма</th>
                  <th scope="col">Создан</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <OrderRow key={String(order.order_id)} order={order} showAddress={showAddress} />
                ))}
              </tbody>
            </table>
          </ScrollShadow>
        ) : (
          <p className="mt-2 text-small text-fg-2">Заказы не переданы.</p>
        )}
      </section>
    </div>
  );
}

function formatDateOnly(value?: string | null) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date);
}

function OrderRow({ order, showAddress }: { order: CourierReportOrder; showAddress: boolean }) {
  const status = toInt(order.current_status?.status, -1);
  const canceled = [5, 50, 51, 52, 53, 54].includes(status);

  return (
    <tr className={canceled ? 'text-fg-2' : undefined}>
      <td className="whitespace-nowrap font-semibold">{safeText(order.order_id, '')}</td>
      <td>
        {order.current_status ? (
          <StatusBadge status={status} label={order.current_status.status_name} />
        ) : (
          <span className="text-fg-2">—</span>
        )}
      </td>
      {showAddress ? <td className="min-w-64">{buildAddressText(order.delivery_address)}</td> : null}
      <td className="whitespace-nowrap">{safeText(order.payment_type?.name, '')}</td>
      <td className={canceled ? 'text-right line-through' : 'text-right'}>
        <MoneyValue value={getOrderTotalWithServiceFee(order)} />
      </td>
      <td className="text-fg-2"><DateTimeValue value={order.order_created} /></td>
    </tr>
  );
}

function ShiftDocumentsSection({ shiftId, courierId }: { shiftId: string; courierId: string }) {
  const documentsQuery = useQuery({
    queryKey: queryKeys.courierShiftDocuments(shiftId, courierId),
    queryFn: () => getCourierShiftDocuments({ shiftId, courierId, limit: 50 }),
  });
  const documents = documentsQuery.data?.documents ?? [];

  return (
    <section className="mt-10 border-t border-line pt-3">
      <h2 className="label-text">Документы смены</h2>
      {documentsQuery.isLoading ? (
        <p className="mt-2 text-small text-fg-2">Загрузка документов…</p>
      ) : documentsQuery.isError ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-small text-accent-text">{documentsQuery.error.message}</p>
          <Button variant="secondary" onClick={() => void documentsQuery.refetch()}>
            Повторить
          </Button>
        </div>
      ) : documents.length ? (
        <ul className="mt-1">
          {documents.map((item) => (
            <ShiftDocumentRow key={item.document_id} document={item} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-small text-fg-2">
          Документов пока нет: он формируется при закрытии смены.
        </p>
      )}
    </section>
  );
}

function ShiftDocumentRow({ document }: { document: CourierShiftDocumentSummary }) {
  const pending = toNumber(document.pending_orders_count);

  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        to={shiftDocumentUrl(document.document_id)}
        className="flex items-center gap-3 py-3 hover:text-fg"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">
              {safeText(document.title, `Документ смены № ${document.document_id}`)}
            </span>
            {document.is_supplement ? (
              <span className="rounded border border-line px-1.5 text-small text-fg-2">
                Дополнительный
              </span>
            ) : null}
            {pending > 0 ? (
              <span className="num rounded border border-accent px-1.5 text-small text-accent-text">
                В пути: {pending}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-small text-fg-2">
            Сформирован <DateTimeValue value={document.created_at} />
          </p>
          <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-small text-fg-2">
            <span>
              К выплате курьеру:{' '}
              <span className="font-semibold text-fg">
                <MoneyValue value={document.totals?.payout_total} />
              </span>
            </span>
            <span>
              Наличные к сдаче:{' '}
              <span className="font-semibold text-fg">
                <MoneyValue value={document.totals?.cash_amount} />
              </span>
            </span>
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-fg-2" aria-hidden="true" />
      </Link>
    </li>
  );
}
