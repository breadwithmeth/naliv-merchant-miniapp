import type { ReactNode } from 'react';

export function EmptyState({
  title,
  message,
  icon,
}: {
  title: string;
  message?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 py-16 text-center md:py-20">
      {icon ? (
        <span className="text-fg-2 [&>svg]:h-10 [&>svg]:w-10 [&>svg]:stroke-[1.2]" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <h2 className="font-display text-[28px] font-medium leading-tight">{title}</h2>
      {message ? <p className="max-w-sm text-body text-fg-2">{message}</p> : null}
    </div>
  );
}
