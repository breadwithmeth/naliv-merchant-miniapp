import { Link, useNavigate } from 'react-router-dom';
import { elapsedSince, formatDuration, formatMoney, formatTime, meaningfulText, safeText, toInt } from '../lib/format';
import { getOrderTotalWithServiceFee } from '../lib/orderTotals';
import type { OrderSummary } from '../types/api';
import { ScrollShadow } from './ScrollShadow';
import { StatusBadge } from './StatusBadge';

/** Адрес без заглушки «Адрес не указан»: пустые поля скрываем. */
function readAddress(order: OrderSummary) {
  const address = order.delivery_address;
  const base = address?.address?.trim() || address?.name?.trim();
  if (!base) return null;
  const apartment = address?.details?.apartment?.trim();
  return apartment ? `${base}, кв. ${apartment}` : base;
}

function readMeta(order: OrderSummary, now: number) {
  const time = formatTime(order.log_timestamp);
  const elapsed = elapsedSince(order.log_timestamp, now);
  const age = elapsed === null ? '' : formatDuration(elapsed);
  const parts = [
    time,
    age ? (age === 'только что' ? age : `${age} назад`) : '',
    meaningfulText(order.user?.name),
  ].filter(Boolean);
  return parts.join(' · ');
}

function orderPath(order: OrderSummary) {
  return `/orders/${order.order_id}`;
}

/** Строка списка заказов (телефон и планшет). */
export function OrderRow({ order, now }: { order: OrderSummary; now: number }) {
  const status = order.current_status?.status ?? null;
  const address = readAddress(order);
  const payment = order.payment_type?.name?.trim();
  const meta = readMeta(order, now);
  const note = order.extra?.trim();

  return (
    <Link
      to={orderPath(order)}
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-line px-4 py-3.5 transition-colors hover:bg-surface-1 md:px-0"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="num shrink-0 text-[17px] font-semibold">№ {toInt(order.order_id)}</span>
        <StatusBadge status={status} label={order.current_status?.status_name} />
      </div>
      <span className="num row-span-2 whitespace-nowrap text-right font-display text-money font-medium">
        {formatMoney(getOrderTotalWithServiceFee(order))}
        {payment ? (
          <span className="mt-0.5 block max-w-[9rem] truncate font-sans text-xs font-normal text-fg-2">
            {payment}
          </span>
        ) : null}
      </span>
      {meta ? <span className="num truncate text-small text-fg-2">{meta}</span> : <span />}
      {address ? (
        <span className="col-span-2 truncate text-sm">{address}</span>
      ) : null}
      {note ? (
        <span className="col-span-2 line-clamp-2 text-small text-warn">{note}</span>
      ) : null}
    </Link>
  );
}

/** Плоская таблица заказов (от 1024 px). */
export function OrdersTable({ orders }: { orders: OrderSummary[] }) {
  const navigate = useNavigate();

  return (
    <ScrollShadow label="Таблица заказов">
      <table className="data-table min-w-[720px]">
        <thead>
          <tr>
            <th scope="col">№</th>
            <th scope="col">Статус</th>
            <th scope="col">Создан</th>
            <th scope="col">Клиент</th>
            <th scope="col">Адрес</th>
            <th scope="col">Оплата</th>
            <th scope="col" className="!text-right">
              Сумма
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const note = order.extra?.trim();
            return (
              <tr
                key={order.order_id ?? order.order_uuid}
                onClick={() => navigate(orderPath(order))}
                className="cursor-pointer transition-colors hover:bg-surface-1"
              >
                <td className="whitespace-nowrap font-semibold">
                  <Link to={orderPath(order)} onClick={(event) => event.stopPropagation()}>
                    {toInt(order.order_id)}
                  </Link>
                </td>
                <td>
                  <StatusBadge
                    status={order.current_status?.status ?? null}
                    label={order.current_status?.status_name}
                  />
                </td>
                <td className="whitespace-nowrap text-fg-2">{formatTime(order.log_timestamp)}</td>
                <td className="max-w-[180px] truncate">{meaningfulText(order.user?.name)}</td>
                <td>
                  {readAddress(order) ?? ''}
                  {note ? <span className="mt-0.5 block text-small text-warn">{note}</span> : null}
                </td>
                <td className="whitespace-nowrap text-fg-2">{safeText(order.payment_type?.name, '')}</td>
                <td className="whitespace-nowrap text-right font-display text-xl">
                  {formatMoney(getOrderTotalWithServiceFee(order))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollShadow>
  );
}

/** Заглушки строк на время загрузки. */
export function OrderRowsSkeleton({ rows = 6 }: { rows?: number }) {
  const widths = ['80%', '65%', '90%', '55%', '75%', '70%', '60%', '85%'];
  return (
    <div aria-busy="true" aria-label="Загружаем заказы" className="-mx-4 md:mx-0">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="grid grid-cols-[minmax(0,1fr)_84px] gap-2.5 border-b border-line px-4 py-4 md:px-0"
        >
          <div className="skeleton h-[18px] w-3/5" />
          <div className="skeleton row-span-2 h-[26px]" />
          <div className="skeleton h-3 w-2/5 bg-surface-2" />
          <div
            className="skeleton col-span-2 h-3.5 bg-surface-2"
            style={{ width: widths[index % widths.length] }}
          />
        </div>
      ))}
    </div>
  );
}
