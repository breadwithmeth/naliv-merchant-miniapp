import { create } from 'zustand';

/**
 * Состояние SSE-канала заказов:
 * - idle — канал не запущен (нет авторизации/магазина);
 * - connecting — первое подключение или переподключение;
 * - open — поток открыт, сервер прислал `ready`;
 * - error — соединение потеряно, ждём следующей попытки.
 */
export type RealtimeStatus = 'idle' | 'connecting' | 'open' | 'error';

type RealtimeState = {
  status: RealtimeStatus;
  lastEventAt: number | null;
  setStatus: (status: RealtimeStatus) => void;
  markEvent: () => void;
};

export const useRealtimeStore = create<RealtimeState>((set) => ({
  status: 'idle',
  lastEventAt: null,
  setStatus: (status) => set({ status }),
  markEvent: () => set({ lastEventAt: Date.now() }),
}));

export function useRealtimeConnected() {
  return useRealtimeStore((state) => state.status === 'open');
}
