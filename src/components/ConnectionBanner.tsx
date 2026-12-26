import { clsx } from 'clsx';
import { WifiOff } from 'lucide-react';
import { useRealtimeDown } from '../hooks/useConnectionState';
import { useOrdersList } from '../hooks/useOrdersList';
import { formatTime } from '../lib/format';

/**
 * Полоса «нет связи» под шапкой: сервер недоступен или отвалился live-канал.
 * Показывает время последних данных списка заказов.
 */
export function ConnectionBanner({ className }: { className?: string }) {
  // Тот же ключ, что у Layout и OrdersPage — лишнего запроса нет.
  const ordersQuery = useOrdersList(1);
  const { down: realtimeDown } = useRealtimeDown();
  const apiDown = ordersQuery.isError;

  if (!apiDown && !realtimeDown) return null;

  const dataTime = ordersQuery.dataUpdatedAt ? formatTime(ordersQuery.dataUpdatedAt) : '';

  return (
    <div
      role="status"
      className={clsx(
        'flex items-start gap-2.5 bg-bad-bg px-4 py-2.5 text-small text-bad md:px-8',
        className,
      )}
    >
      <WifiOff className="mt-px h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <span className="num">
        {apiDown
          ? `Нет связи с сервером.${dataTime ? ` Показаны данные от ${dataTime},` : ''} переподключаемся…`
          : `Нет live-обновлений: список обновляется раз в 30 с${dataTime ? `, данные от ${dataTime}` : ''}. Переподключаемся…`}
      </span>
    </div>
  );
}
