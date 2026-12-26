import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { useEffect, useId, type ReactNode } from 'react';
import { Button } from './Button';

/**
 * Диалог: на телефоне — нижний лист (или весь экран при `fullScreen`),
 * от 768px — окно по центру.
 */
export function Dialog({
  open,
  title,
  children,
  footer,
  onClose,
  fullScreen,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  fullScreen?: boolean;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className={clsx(
        'fixed inset-0 z-50 flex justify-center bg-scrim/60 md:items-center md:p-6',
        fullScreen ? 'items-stretch' : 'items-end',
      )}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={clsx(
          'flex w-full flex-col overflow-hidden bg-surface-1 text-fg md:max-h-[90vh] md:max-w-lg md:rounded-lg md:border md:border-line',
          fullScreen
            ? 'h-full pt-[var(--app-top-inset)] md:h-auto md:pt-0'
            : 'max-h-[92vh] rounded-t-lg border-t border-line',
        )}
      >
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line py-1 pl-4 pr-1">
          <h2 id={titleId} className="section-title min-w-0">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Закрыть"
            icon={<X className="h-5 w-5" aria-hidden="true" />}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-col-reverse gap-2 border-t border-line px-4 [&>*]:w-full sm:[&>*]:w-auto pb-[calc(12px+var(--app-bottom-inset))] pt-3 sm:flex-row sm:justify-end md:pb-3">
            {footer}
          </div>
        ) : (
          <div className="pb-[var(--app-bottom-inset)] md:pb-0" />
        )}
      </div>
    </div>
  );
}
