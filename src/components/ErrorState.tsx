import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({
  title = 'Не удалось загрузить данные',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2.5 px-6 py-16 text-center md:py-20">
      <AlertTriangle className="h-10 w-10 stroke-[1.2] text-bad" aria-hidden="true" />
      <h2 className="font-display text-[28px] font-medium leading-tight">{title}</h2>
      {message ? <p className="max-w-sm text-body text-fg-2">{message}</p> : null}
      {onRetry ? (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Повторить
        </Button>
      ) : null}
    </div>
  );
}
