import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/** Плоская секция: линия сверху вместо карточки, заголовок прописными. */
export function Section({
  title,
  aside,
  children,
  className,
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx('border-t border-line pt-3', className)}>
      {title || aside ? (
        <div className="mb-2 flex items-center justify-between gap-3">
          {title ? <h2 className="label-text">{title}</h2> : <span />}
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}
