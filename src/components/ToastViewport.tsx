import { CheckCircle2, Info, Volume2, X, XCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';
import { useToastStore, type Toast, type ToastType } from '../store/toasts';

const icons: Record<Exclude<ToastType, 'order'>, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

const iconTones: Record<Exclude<ToastType, 'order'>, string> = {
  success: 'text-ok',
  error: 'text-bad',
  info: 'text-fg-2',
};

/**
 * Тосты под верхней панелью. Должен рендериться внутри роутера:
 * у тоста нового заказа есть ссылка «Открыть».
 */
export function ToastViewport() {
  const { toasts, dismissToast } = useToastStore();

  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 top-[calc(var(--app-top-inset)+72px)] z-[70] flex flex-col gap-2 md:left-auto md:right-6 md:w-[380px]">
      {toasts.map((toast) =>
        toast.type === 'order' ? (
          <OrderToast key={toast.id} toast={toast} onDismiss={() => dismissToast(toast.id)} />
        ) : (
          <PlainToast key={toast.id} toast={toast} onDismiss={() => dismissToast(toast.id)} />
        ),
      )}
    </div>
  );
}

function OrderToast({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="pointer-events-auto flex items-center gap-3 rounded-lg bg-accent py-3 pl-3.5 pr-3 text-on-accent shadow-pop"
    >
      <Volume2 className="h-[22px] w-[22px] shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="num text-body font-semibold">{toast.title}</p>
        {toast.message ? <p className="num truncate text-small">{toast.message}</p> : null}
      </div>
      <Link
        to={toast.orderId ? `/orders/${toast.orderId}` : '/'}
        onClick={onDismiss}
        className="flex h-touch shrink-0 items-center rounded-md bg-on-accent px-3.5 text-body font-semibold text-accent focus-visible:outline-on-accent"
      >
        Открыть
      </Link>
    </div>
  );
}

function PlainToast({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const type = toast.type as Exclude<ToastType, 'order'>;
  const Icon = icons[type];

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex gap-3 rounded-lg border border-line bg-surface-1 py-3 pl-3.5 pr-1 text-fg shadow-pop"
    >
      <Icon className={clsx('mt-0.5 h-5 w-5 shrink-0', iconTones[type])} aria-hidden="true" />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-body font-semibold">{toast.title}</p>
        {toast.message ? <p className="mt-0.5 text-small text-fg-2">{toast.message}</p> : null}
      </div>
      <button
        className="-my-2 flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-2 hover:text-fg"
        type="button"
        aria-label="Закрыть уведомление"
        onClick={onDismiss}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
