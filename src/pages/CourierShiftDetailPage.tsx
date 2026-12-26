import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChevronRight, RefreshCw } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getCourierShiftDetail, getCourierShiftDocuments } from '../api/couriers';
import { Button } from '../components/Button';
import { DateTimeValue } from '../components/DateTimeValue';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { MoneyValue } from '../components/MoneyValue';
import { StatusBadge } from '../components/StatusBadge';
import { buildAddressText, safeText, toInt, toNumber } from '../lib/format';
import {
  getOrderTotalWithServiceFee,
  getPaymentTotalWithServiceFee,
} from '../lib/orderTotals';
import { queryKeys } from '../lib/query';
import { shiftDocumentUrl } from '../lib/shiftDocuments';
import type {
  CourierReportOrder,
  CourierShiftDocumentSummary,
  PaymentTypeSummary,
} from '../types/api';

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
        title="Не указан courier_id"
        message="Для загрузки смены backend требует ID курьера."
        icon={<AlertTriangle className="h-6 w-6" />}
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
  const shiftTotal = orders.length
    ? orders.reduce((sum, order) => sum + getOrderTotalWithServiceFee(order), 0)
    : toNumber(shift.totals?.total_amount ?? shift.total_amount);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title text-ink">
            Смена #{String(shift.shift_id ?? shift.id ?? shiftId)}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Курьер: {safeText(shift.courier?.name ?? shift.courier?.login, `ID ${courierId}`)}
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => void shiftQuery.refetch()}
          icon={<RefreshCw className="h-4 w-4" />}
        >
          Обновить
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Начало" value={<DateTimeValue value={shift.started_at} />} />
        <Metric label="Окончание" value={<DateTimeValue value={shift.ended_at} />} />
        <Metric label="Заказы" value={toNumber(shift.totals?.orders_count ?? shift.orders_count)} />
        <Metric
          label="Сумма"
          value={<MoneyValue value={shiftTotal} />}
        />
      </section>

      {shiftId ? <ShiftDocumentsBlock shiftId={shiftId} courierId={courierId} /> : null}

      <section className="rounded-none border border-line bg-card p-4 shadow-none">
        <h2 className="section-title text-ink">Типы оплаты</h2>
        {paymentTypes.length ? (
          <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {paymentTypes.map((type) => (
              <PaymentTypeBlock key={safeText(type.name)} type={type} />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Backend не передал разрез по оплате.</p>
        )}
      </section>

      <section className="overflow-hidden rounded-none border border-line bg-card shadow-none">
        <div className="border-b border-line px-4 py-3">
          <h2 className="section-title text-ink">Заказы смены</h2>
        </div>
        {orders.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-mutedSurface text-left label-text text-muted">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3">Адрес</th>
                  <th className="px-4 py-3">Тип оплаты</th>
                  <th className="px-4 py-3">Сумма</th>
                  <th className="px-4 py-3">Создан</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((order) => (
                  <OrderRow key={String(order.order_id)} order={order} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-5 text-sm text-muted">Заказы не переданы backend.</p>
        )}
      </section>
    </div>
  );
}

function ShiftDocumentsBlock({
  shiftId,
  courierId,
}: {
  shiftId: string;
  courierId: string;
}) {
  const documentsQuery = useQuery({
    queryKey: queryKeys.courierShiftDocuments(shiftId, courierId),
    queryFn: () => getCourierShiftDocuments({ shiftId, courierId, limit: 50 }),
  });

  const documents = documentsQuery.data?.documents ?? [];

  return (
    <section className="overflow-hidden rounded-none border border-line bg-card shadow-none">
      <div className="border-b border-line px-4 py-3">
        <h2 className="section-title text-ink">Документы смены</h2>
      </div>
      {documentsQuery.isLoading ? (
        <p className="px-4 py-5 text-sm text-muted">Загрузка документов…</p>
      ) : documentsQuery.isError ? (
        <div className="flex items-center justify-between gap-3 px-4 py-5 text-sm">
          <p className="text-accent">{documentsQuery.error.message}</p>
          <Button
            variant="secondary"
            className="min-h-9 px-3 py-1.5"
            onClick={() => void documentsQuery.refetch()}
          >
            Повторить
          </Button>
        </div>
      ) : documents.length ? (
        <ul className="divide-y divide-line">
          {documents.map((item) => (
            <ShiftDocumentItem key={item.document_id} document={item} />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-muted">
          Документов пока нет: он формируется при закрытии смены.
        </p>
      )}
    </section>
  );
}

function ShiftDocumentItem({ document }: { document: CourierShiftDocumentSummary }) {
  const pending = toNumber(document.pending_orders_count);

  return (
    <li>
      <Link
        to={shiftDocumentUrl(document.document_id)}
        className="flex items-center gap-3 px-4 py-3 transition hover:bg-mutedSurface"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-ink">
              {safeText(document.title, `Документ смены № ${document.document_id}`)}
            </p>
            {document.is_supplement ? (
              <span className="label-text border border-line px-2 py-0.5 text-muted">
                Дополнительный
              </span>
            ) : null}
            {pending > 0 ? (
              <span className="label-text border border-accent px-2 py-0.5 text-accent">
                В пути: {pending}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted">
            Сформирован <DateTimeValue value={document.created_at} />
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span className="text-muted">
              К выплате курьеру:{' '}
              <span className="font-semibold text-ink">
                <MoneyValue value={document.totals?.payout_total} />
              </span>
            </span>
            <span className="text-muted">
              Наличные к сдаче:{' '}
              <span className="font-semibold text-ink">
                <MoneyValue value={document.totals?.cash_amount} />
              </span>
            </span>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
      </Link>
    </li>
  );
}

function Metric({ label, value }: { label: string; value: JSX.Element | number }) {
  return (
    <div className="rounded-none border border-line bg-card p-4 shadow-none">
      <p className="label-text text-muted">{label}</p>
      <p className="mt-2 text-3xl font-black leading-none text-ink">{value}</p>
    </div>
  );
}

function PaymentTypeBlock({ type }: { type: PaymentTypeSummary }) {
  return (
    <div className="rounded-none bg-mutedSurface px-3 py-2 text-sm">
      <p className="font-semibold text-ink">{safeText(type.name)}</p>
      <div className="mt-2 space-y-1 text-muted">
        <p>Заказы: {toNumber(type.orders)}</p>
        <p>
          Сумма:{' '}
          <MoneyValue
            value={getPaymentTotalWithServiceFee(type)}
          />
        </p>
      </div>
    </div>
  );
}

function OrderRow({ order }: { order: CourierReportOrder }) {
  const status = toInt(order.current_status?.status, -1);
  const canceled = [5, 50, 51, 52, 53, 54].includes(status);

  return (
    <tr className={canceled ? 'bg-accent/10 align-top' : 'align-top'}>
      <td className="px-4 py-3 font-semibold text-ink">#{safeText(order.order_id, '-')}</td>
      <td className="px-4 py-3">
        <StatusBadge status={status} label={order.current_status?.status_name} />
      </td>
      <td className="min-w-72 px-4 py-3">{buildAddressText(order.delivery_address)}</td>
      <td className="px-4 py-3">{safeText(order.payment_type?.name, 'Не указан')}</td>
      <td className="px-4 py-3"><MoneyValue value={getOrderTotalWithServiceFee(order)} /></td>
      <td className="px-4 py-3"><DateTimeValue value={order.order_created} /></td>
    </tr>
  );
}
