import { clsx } from 'clsx';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Горизонтальная прокрутка для широких таблиц: на краях появляются
 * тени-подсказки, когда за ними есть содержимое.
 */
export function ScrollShadow({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  /** Подпись для области прокрутки (доступна с клавиатуры). */
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    const maxScroll = element.scrollWidth - element.clientWidth;
    setEdges({
      left: element.scrollLeft > 1,
      right: maxScroll - element.scrollLeft > 1,
    });
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [update]);

  const scrollable = edges.left || edges.right;

  return (
    <div className={clsx('relative', className)}>
      <div
        ref={ref}
        onScroll={update}
        className="overflow-x-auto"
        tabIndex={scrollable ? 0 : undefined}
        role={scrollable ? 'region' : undefined}
        aria-label={scrollable ? label : undefined}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        className={clsx(
          'pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-scrim/25 to-scrim/0 transition-opacity',
          edges.left ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden="true"
        className={clsx(
          'pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-scrim/25 to-scrim/0 transition-opacity',
          edges.right ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}
