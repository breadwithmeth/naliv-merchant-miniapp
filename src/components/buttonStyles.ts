import { clsx } from 'clsx';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'default' | 'lg' | 'icon';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent font-semibold text-on-accent hover:bg-accent/90 focus-visible:outline-fg',
  secondary: 'border border-control bg-transparent font-medium text-fg hover:bg-surface-2',
  danger: 'border border-control bg-transparent font-medium text-bad hover:bg-bad-bg',
  ghost: 'bg-transparent font-medium text-fg-2 hover:bg-surface-2 hover:text-fg',
};

const sizes: Record<ButtonSize, string> = {
  default: 'min-h-field px-4 text-body',
  lg: 'min-h-action px-5 text-[17px]',
  icon: 'h-touch w-touch shrink-0 px-0',
};

/** Общие классы кнопки — для ссылок, оформленных как кнопка. */
export function buttonClassName(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'default',
  className?: string,
) {
  return clsx(
    'inline-flex items-center justify-center gap-2 rounded-lg leading-tight transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45',
    variants[variant],
    sizes[size],
    className,
  );
}

