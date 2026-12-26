import { useEffect, useState } from 'react';
import { useRealtimeStore } from '../store/realtime';

/** Сколько ждать переподключения, прежде чем показывать «Офлайн». */
const REALTIME_DOWN_DELAY_MS = 3_000;

/**
 * Состояние live-канала для интерфейса. Короткие обрывы (переподключение
 * за пару секунд) не показываем, чтобы индикатор не мигал.
 */
export function useRealtimeDown() {
  const status = useRealtimeStore((state) => state.status);
  const [down, setDown] = useState(false);

  useEffect(() => {
    if (status === 'open' || status === 'idle') {
      setDown(false);
      return undefined;
    }
    if (status === 'error') {
      const timer = window.setTimeout(() => setDown(true), REALTIME_DOWN_DELAY_MS);
      return () => window.clearTimeout(timer);
    }
    // connecting — оставляем прежнее значение.
    return undefined;
  }, [status]);

  return { status, down };
}
