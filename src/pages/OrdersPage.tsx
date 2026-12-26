import { clsx } from 'clsx';
import { Package, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Kpi } from '../components/Kpi';
import { OrderRow, OrderRowsSkeleton, OrdersTable } from '../components/OrderRow';
import { useOrdersList } from '../hooks/useOrdersList';
import { elapsedSince, formatDuration, formatTime } from '../lib/format';
import {
  countOrderGroups,
  filterOrders,
  getOrderStatus,
  ORDER_FILTERS,
  type OrderFilterId,
} from '../lib/orderFilters';
import type { OrderSummary } from '../types/api';

/** Статусы «в работе у магазина»: для показателя «дольше всех ждёт». */
const IN_WORK_STATUSES = [0, 1, 11, 12];

export function OrdersPage() {
  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<OrderFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());

  // Общий с Layout запрос (тот же ключ): сигнал о новых заказах — в Layout.
  const ordersQuery = useOrdersList(page);

  const rawOrders = ordersQuery.data?.orders;
  const orders = useMemo(() => rawOrders ?? [], [rawOrders]);
  const pagination = ordersQuery.data?.pagination;
  const counts = useMemo(() => countOrderGroups(orders), [orders]);
  const visibleOrders = useMemo(
    () => filterOrders(orders, activeFilter, searchQuery),
    [activeFilter, orders, searchQuery],
  );
  const oldestInWork = useMemo(() => findOldestInWork(orders, now), [orders, now]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const loading = ordersQuery.isLoading;
  const failedWithoutData = ordersQuery.isError && !rawOrders;
  const hasSearch = searchQuery.trim().length > 0;

  let updatedText = `обновлено ${formatUpdatedAgo(ordersQuery.dataUpdatedAt, now)}`;
  if (loading) updatedText = 'загружаем…';
  else if (ordersQuery.isError && ordersQuery.dataUpdatedAt) {
    updatedText = `данные от ${formatTime(ordersQuery.dataUpdatedAt)}`;
  }

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
        <div className="flex items-center justify-between gap-3 md:justify-start md:gap-4">
          <h1 className="page-title">Заказы</h1>
          <div className="flex items-center text-xs text-fg-2 md:text-small">
            <span>{updatedText}</span>
            <button
              type="button"
              onClick={() => void ordersQuery.refetch()}
              disabled={ordersQuery.isFetching}
              aria-label="Обновить список"
              className="-mr-3 flex h-touch w-touch items-center justify-center rounded-lg text-fg-2 hover:text-fg disabled:opacity-60 md:mr-0"
            >
              <RefreshCw
                className={clsx('h-4 w-4', ordersQuery.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <label className="field flex cursor-text items-center gap-2 md:w-[340px]">
          <Search className="h-[18px] w-[18px] shrink-0 text-fg-2" aria-hidden="true" />
          <span className="sr-only">Поиск заказа</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Номер, клиент или адрес"
            enterKeyHint="search"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-body-l outline-none placeholder:text-fg-2"
          />
        </label>
      </div>

      {/* Показатели — от 768 px */}
      <div className="mt-8 hidden grid-cols-4 gap-6 md:grid">
        <Kpi
          size="lg"
          label="Новые"
          value={loading ? '—' : counts.new ?? 0}
          note="ждут принятия"
          tone={counts.new ? 'accent' : undefined}
        />
        <Kpi
          size="lg"
          label="В сборке"
          value={loading ? '—' : counts.collecting ?? 0}
          note={`принято, не собрано: ${counts.accepted ?? 0}`}
        />
        <Kpi
          size="lg"
          label="Готовы к выдаче"
          value={loading ? '—' : counts.ready ?? 0}
          note="ждут курьера"
        />
        <Kpi
          size="lg"
          experimental
          label="Дольше всех ждёт"
          value={oldestInWork ? formatDuration(oldestInWork.ms) : '—'}
          note={
            oldestInWork
              ? `№ ${oldestInWork.orderId} · по времени заказа · бета`
              : 'нет заказов в работе · бета'
          }
        />
      </div>

      <div className="relative -mx-4 mt-2 border-b border-line md:mx-0 md:mt-8">
        <nav
          aria-label="Фильтр по статусу"
          className="no-scrollbar flex gap-[22px] overflow-x-auto px-4 md:gap-7 md:px-0"
        >
          {ORDER_FILTERS.map((filter) => {
            const active = activeFilter === filter.id;
            const count = counts[filter.id] ?? 0;
            const highlight = filter.id === 'new' && count > 0;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveFilter(filter.id)}
                className={clsx(
                  '-mb-px h-touch shrink-0 whitespace-nowrap border-b-2 text-body font-medium transition-colors',
                  active ? 'border-fg text-fg' : 'border-transparent text-fg-2 hover:text-fg',
                )}
              >
                {filter.label}{' '}
                <span
                  className={clsx(
                    'num',
                    highlight ? 'font-semibold text-accent-text' : 'font-normal text-fg-2',
                  )}
                >
                  {loading ? '—' : count}
                </span>
              </button>
            );
          })}
        </nav>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-r from-bg/0 to-bg md:hidden"
        />
      </div>

      {loading ? <OrderRowsSkeleton /> : null}

      {failedWithoutData ? (
        <ErrorState
          message={ordersQuery.error?.message}
          onRetry={() => void ordersQuery.refetch()}
        />
      ) : null}

      {!loading && !failedWithoutData && !visibleOrders.length ? (
        hasSearch ? (
          <EmptyState
            title="Ничего не найдено"
            message="Проверьте номер или измените запрос."
            icon={<Search />}
          />
        ) : activeFilter === 'all' || activeFilter === 'new' ? (
          <EmptyState
            title="Новых заказов нет"
            message="Когда придёт заказ, он появится здесь сам — со звуком и вибрацией."
            icon={<Package />}
          />
        ) : (
          <EmptyState
            title="В этом статусе пусто"
            message="Выберите другой фильтр."
            icon={<Package />}
          />
        )
      ) : null}

      {visibleOrders.length ? (
        <>
          <div className="-mx-4 md:mx-0 lg:hidden">
            {visibleOrders.map((order) => (
              <OrderRow key={order.order_id ?? order.order_uuid} order={order} now={now} />
            ))}
          </div>
          <div className="hidden lg:block">
            <OrdersTable orders={visibleOrders} />
          </div>
        </>
      ) : null}

      {pagination && (pagination.hasPrev || pagination.hasNext || page > 1) ? (
        <div className="mt-6 flex items-center justify-between gap-3">
          <span className="num text-small text-fg-2">
            Страница {pagination.page ?? page}
            {pagination.totalPages ? ` из ${pagination.totalPages}` : ''}
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!pagination.hasPrev || page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Назад
            </Button>
            <Button
              variant="secondary"
              disabled={!pagination.hasNext}
              onClick={() => setPage((value) => value + 1)}
            >
              Далее
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function findOldestInWork(orders: OrderSummary[], now: number) {
  let oldest: { orderId: string; ms: number } | null = null;
  for (const order of orders) {
    if (!IN_WORK_STATUSES.includes(getOrderStatus(order))) continue;
    const ms = elapsedSince(order.log_timestamp, now);
    if (ms === null) continue;
    if (!oldest || ms > oldest.ms) {
      oldest = { orderId: String(order.order_id ?? ''), ms };
    }
  }
  return oldest;
}

function formatUpdatedAgo(dataUpdatedAt: number, now: number) {
  if (!dataUpdatedAt) return 'нет данных';

  const seconds = Math.max(0, Math.floor((now - dataUpdatedAt) / 1000));
  if (seconds < 5) return 'только что';
  if (seconds < 60) return `${seconds} сек назад`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} мин назад`;

  const hours = Math.floor(minutes / 60);
  return `${hours} ч назад`;
}
