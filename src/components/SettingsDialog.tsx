import { clsx } from 'clsx';
import { LogOut, Store } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth';
import { THEME_OPTIONS, useThemeStore } from '../store/theme';
import { triggerTelegramImpact } from '../telegram/webApp';
import { Button } from './Button';
import { buttonClassName } from './buttonStyles';
import { Dialog } from './Dialog';

export function SettingsDialog({
  open,
  storeLabel,
  onClose,
}: {
  open: boolean;
  storeLabel: string;
  onClose: () => void;
}) {
  const mode = useAuthStore((state) => state.mode);
  const employee = useAuthStore((state) => state.employee);
  const logout = useAuthStore((state) => state.logout);
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);
  const navigate = useNavigate();
  const isPacker = mode === 'packer';

  const handleLogout = () => {
    onClose();
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <Dialog open={open} title="Настройки" onClose={onClose}>
      <div className="space-y-6">
        <section>
          <h3 className="label-text">Магазин</h3>
          <p className="mt-1.5 text-body-l font-semibold">{storeLabel}</p>
          {employee ? (
            <p className="text-small text-fg-2">{employee.name || employee.login}</p>
          ) : null}
          {isPacker ? (
            <Link
              to="/select-business"
              onClick={onClose}
              className={buttonClassName('secondary', 'default', 'mt-3 w-full')}
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              Сменить магазин
            </Link>
          ) : null}
        </section>

        <fieldset className="border-t border-line pt-3">
          <legend className="label-text float-left w-full">Тема</legend>
          <div className="clear-both grid grid-cols-3 gap-1 rounded-lg border border-control p-1 pt-1">
            {THEME_OPTIONS.map((option) => {
              const active = preference === option.value;
              return (
                <label
                  key={option.value}
                  className={clsx(
                    'flex min-h-touch cursor-pointer items-center justify-center rounded-md px-1 text-center text-small font-medium leading-tight transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-fg',
                    active ? 'bg-fg text-bg' : 'text-fg-2 hover:text-fg',
                  )}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={option.value}
                    checked={active}
                    onChange={() => {
                      triggerTelegramImpact();
                      setPreference(option.value);
                    }}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-small text-fg-2">
            «Как в системе» повторяет тему телефона или Telegram.
          </p>
        </fieldset>

        <section className="border-t border-line pt-4">
          <Button
            variant="danger"
            className="w-full"
            onClick={handleLogout}
            icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
          >
            Выйти из аккаунта
          </Button>
        </section>
      </div>
    </Dialog>
  );
}
