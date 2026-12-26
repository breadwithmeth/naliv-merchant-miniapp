import { clsx } from 'clsx';
import { Ellipsis } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { triggerTelegramImpact } from '../telegram/webApp';

export type OverflowMenuItem = {
  label: string;
  onSelect: () => void;
  tone?: 'bad';
  hidden?: boolean;
};

/** Кнопка «⋯» с меню второстепенных действий. */
export function OverflowMenu({ label, items }: { label: string; items: OverflowMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const visible = items.filter((item) => !item.hidden);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (!visible.length) return <span className="h-touch w-touch" aria-hidden="true" />;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          triggerTelegramImpact();
          setOpen((value) => !value);
        }}
        className="flex h-touch w-touch items-center justify-center rounded-lg text-fg"
      >
        <Ellipsis className="h-[22px] w-[22px]" aria-hidden="true" />
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full z-40 mt-1 min-w-[232px] overflow-hidden rounded-lg border border-line bg-surface-1 py-1 shadow-pop"
        >
          {visible.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={clsx(
                'flex min-h-field w-full items-center px-4 text-left text-body hover:bg-surface-2',
                item.tone === 'bad' ? 'text-bad' : 'text-fg',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
