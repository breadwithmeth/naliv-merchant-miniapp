import { clsx } from 'clsx';
import { ChartColumn, ClipboardList, Clock, MapPin, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useMatch } from 'react-router-dom';
import { useRealtimeDown } from '../hooks/useConnectionState';
import { useNewOrderAlerts } from '../hooks/useNewOrderAlerts';
import { useOrderEvents } from '../hooks/useOrderEvents';
import { useOrdersList } from '../hooks/useOrdersList';
import { countOrderGroups } from '../lib/orderFilters';
import { useAuthStore } from '../store/auth';
import { ConnectionBanner } from './ConnectionBanner';
import { SettingsDialog } from './SettingsDialog';

const navItems = [
  { to: '/', label: 'Заказы', icon: ClipboardList, end: true },
  { to: '/couriers/locations', label: 'Карта', icon: MapPin, end: false },
  { to: '/couriers/reports', label: 'Отчёты', icon: ChartColumn, end: false },
  { to: '/couriers/shifts', label: 'Смены', icon: Clock, end: false },
];

/**
 * Каркас рабочих страниц.
 * - Телефон (<768): верхняя панель (бренд, магазин, Live, настройки) и
 *   нижняя панель разделов. Карточка заказа занимает экран целиком — со
 *   своей шапкой и панелью действия.
 * - От 768: прилипающая горизонтальная навигация, контент до 1280 px.
 */
export function Layout() {
  const mode = useAuthStore((state) => state.mode);
  const businessName = useAuthStore((state) => state.businessName);
  const businessId = useAuthStore((state) => state.businessId);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const orderDetailMatch = useMatch('/orders/:orderId');
  const immersive = Boolean(orderDetailMatch);

  useOrderEvents();
  // Тот же ключ запроса, что и у первой страницы OrdersPage — один опрос на двоих.
  const ordersQuery = useOrdersList(1);
  useNewOrderAlerts(ordersQuery.data?.orders);

  const orderCounts = countOrderGroups(ordersQuery.data?.orders ?? []);
  const attentionCount = (orderCounts.new ?? 0) + (orderCounts.collecting ?? 0);
  const isPacker = mode === 'packer';
  const storeLabel = isPacker
    ? businessName || (businessId ? `Магазин #${businessId}` : 'Магазин не выбран')
    : 'Вход по токену магазина';

  const { status: realtimeStatus, down: realtimeDown } = useRealtimeDown();

  return (
    <div className="min-h-[var(--app-viewport-height,100vh)] bg-bg pl-[var(--app-left-inset)] pr-[var(--app-right-inset)] text-fg">
      {/* Телефон: бренд, магазин, Live, настройки */}
      <header
        className={clsx(
          'sticky top-0 z-30 border-b border-line bg-bg pt-[var(--app-top-inset)] md:hidden print:hidden',
          immersive && 'hidden',
        )}
      >
        <div className="flex items-center justify-between gap-3 py-2.5 pl-4 pr-3">
          <div className="flex min-w-0 flex-col">
            <span className="font-display text-[22px] font-semibold leading-[1.1]">Naliv</span>
            <span className="truncate text-small text-fg-2">{storeLabel}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <LiveIndicator status={realtimeStatus} down={realtimeDown} />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Настройки и выбор магазина"
              className="flex h-touch w-touch items-center justify-center rounded-lg border border-control text-fg"
            >
              <SlidersHorizontal className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* От 768: горизонтальная навигация */}
      <header className="sticky top-0 z-30 hidden border-b border-line bg-bg pt-[var(--app-top-inset)] md:block print:hidden">
        <div className="mx-auto flex max-w-content items-center gap-x-8 px-8">
          <Link to="/" className="shrink-0 font-display text-[26px] font-semibold leading-[64px]">
            Naliv
          </Link>
          <nav aria-label="Разделы" className="no-scrollbar flex min-w-0 gap-7 overflow-x-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'flex h-16 shrink-0 items-center border-b-2 text-body font-medium transition-colors',
                    isActive
                      ? 'border-fg text-fg'
                      : 'border-transparent text-fg-2 hover:text-fg',
                  )
                }
              >
                {item.label}
                {item.to === '/' && orderCounts.new ? (
                  <span className="num ml-1.5 font-semibold text-accent-text">
                    {orderCounts.new}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-5">
            <LiveIndicator status={realtimeStatus} down={realtimeDown} />
            {isPacker ? (
              <Link
                to="/select-business"
                title="Сменить магазин"
                className="flex h-10 max-w-[240px] items-center gap-1.5 rounded-lg border border-control px-3 text-sm font-medium"
              >
                <span className="truncate">{storeLabel}</span>
                <span aria-hidden="true" className="text-fg-2">
                  ▾
                </span>
              </Link>
            ) : (
              <span className="max-w-[200px] truncate text-sm text-fg-2">{storeLabel}</span>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="h-touch text-body font-medium text-fg-2 hover:text-fg"
            >
              Настройки
            </button>
          </div>
        </div>
      </header>

      <ConnectionBanner className={clsx('print:hidden', immersive && 'hidden md:flex')} />

      <main
        className={clsx(
          'mx-auto w-full max-w-content px-4 md:px-8 md:pb-16 md:pt-10 print:max-w-none print:p-0',
          immersive ? 'pb-0 pt-0' : 'pb-[calc(88px+var(--app-bottom-inset))] pt-5',
        )}
      >
        <Outlet />
      </main>

      {/* Телефон: нижняя панель разделов */}
      <nav
        aria-label="Разделы"
        className={clsx(
          'fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-surface-1 pb-[var(--app-bottom-inset)] pl-[var(--app-left-inset)] pr-[var(--app-right-inset)] md:hidden print:hidden',
          immersive && 'hidden',
        )}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  '-mt-px flex min-h-[58px] flex-col items-center justify-center gap-1 border-t-2 pb-1.5 pt-2.5 text-xs font-medium',
                  isActive ? 'border-fg text-fg' : 'border-transparent text-fg-2',
                )
              }
            >
              <span className="relative">
                <Icon className="h-[22px] w-[22px]" strokeWidth={1.6} aria-hidden="true" />
                {item.to === '/' && attentionCount ? (
                  <span className="num absolute -right-3 -top-1.5 min-w-[18px] rounded-full bg-accent px-1 text-center text-[11px] font-semibold leading-[18px] text-on-accent">
                    {attentionCount}
                  </span>
                ) : null}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
              {item.to === '/' && attentionCount ? (
                <span className="sr-only">: {attentionCount} в работе</span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      <SettingsDialog
        open={settingsOpen}
        storeLabel={storeLabel}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

function LiveIndicator({
  status,
  down,
}: {
  status: ReturnType<typeof useRealtimeDown>['status'];
  down: boolean;
}) {
  if (status === 'idle') return null;

  const state = down ? 'down' : status === 'open' ? 'live' : 'connecting';
  const label = state === 'down' ? 'Офлайн' : state === 'live' ? 'Live' : 'Связь…';
  const description =
    state === 'down'
      ? 'Обновления в реальном времени недоступны'
      : state === 'live'
        ? 'Обновления в реальном времени включены'
        : 'Подключение к обновлениям';

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-1 text-xs font-medium md:text-small',
        state === 'down' && 'text-bad',
        state === 'live' && 'text-ok',
        state === 'connecting' && 'text-fg-2',
      )}
      title={description}
    >
      <span
        className={clsx(
          'h-2 w-2 shrink-0 rounded-full bg-current',
          state === 'connecting' && 'animate-pulse',
        )}
        aria-hidden="true"
      />
      {label}
      <span className="sr-only">: {description}</span>
    </span>
  );
}
