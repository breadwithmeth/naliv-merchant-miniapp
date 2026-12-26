import { create } from 'zustand';

/** `order` — сигнал о новом заказе (акцентный, со ссылкой «Открыть»). */
export type ToastType = 'success' | 'error' | 'info' | 'order';

export type Toast = {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  /** Для `order`: заказ, который откроет «Открыть». */
  orderId?: string;
  durationMs?: number;
};

type ToastState = {
  toasts: Toast[];
  showToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
};

const DEFAULT_DURATION_MS = 4200;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  showToast: (toast) => {
    const id = crypto.randomUUID();
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    window.setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((item) => item.id !== id),
      }));
    }, toast.durationMs ?? DEFAULT_DURATION_MS);
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
}));
