import { clsx } from 'clsx';
import { getStatusName, getStatusTone, type StatusTone } from '../lib/statuses';

const tones: Record<StatusTone, string> = {
  fresh: 'bg-accent-bg text-accent-text',
  neutral: 'bg-surface-3 text-fg',
  ok: 'bg-ok-bg text-ok',
  muted: 'bg-surface-2 text-fg-2',
  bad: 'bg-bad-bg text-bad',
  warn: 'bg-warn-bg text-warn',
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status?: number | null;
  label?: string | null;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'inline-flex min-w-0 max-w-full items-center whitespace-nowrap rounded-sm px-[7px] py-[3px] text-label font-semibold uppercase tracking-[0.06em]',
        tones[getStatusTone(status)],
        className,
      )}
    >
      <span className="truncate">{getStatusName(status, label)}</span>
    </span>
  );
}
