import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/**
 * Показатель без рамки и иконки: тонкая линия сверху, подпись прописными,
 * крупная цифра антиквой. `experimental` — янтарная линия для неполных данных.
 */
export function Kpi({
  label,
  value,
  note,
  experimental,
  tone,
  size = 'default',
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  experimental?: boolean;
  tone?: 'accent';
  size?: 'sm' | 'default' | 'lg';
}) {
  return (
    <div
      className={clsx(
        'min-w-0',
        experimental ? 'border-t-2 border-warn pt-[7px]' : 'border-t border-control pt-2',
      )}
    >
      <p className="label-text truncate">{label}</p>
      <p
        className={clsx(
          'num mt-1 whitespace-nowrap font-display font-medium',
          size === 'lg' ? 'text-kpi-lg' : size === 'sm' ? 'text-money' : 'text-kpi',
          tone === 'accent' && 'text-accent-text',
        )}
      >
        {value}
      </p>
      {note ? <p className="mt-0.5 text-small text-fg-2">{note}</p> : null}
    </div>
  );
}
