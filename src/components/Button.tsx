import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { triggerTelegramImpact } from '../telegram/webApp';
import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonStyles';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
};

export function Button({
  className,
  variant = 'primary',
  size = 'default',
  icon,
  children,
  type = 'button',
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={(event) => {
        triggerTelegramImpact();
        onClick?.(event);
      }}
      className={buttonClassName(variant, size, className)}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
