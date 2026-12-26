import { FormEvent, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getPackerBusinesses, loginPacker } from '../api/auth';
import { Button } from '../components/Button';
import { queryKeys } from '../lib/query';
import { hasWorkspace, isAuthenticated, useAuthStore } from '../store/auth';
import { useToastStore } from '../store/toasts';

type LoginMode = 'packer' | 'token';

/**
 * Старый вход по токену магазина (как в прежнем приложении). Оставлен на время перехода
 * на логины сотрудников; выключается сборкой с VITE_LEGACY_LOGIN=false.
 */
const LEGACY_LOGIN_ENABLED = import.meta.env.VITE_LEGACY_LOGIN !== 'false';

const LOGIN_TABS: Array<{ mode: LoginMode; label: string }> = [
  { mode: 'packer', label: 'Сотрудник' },
  { mode: 'token', label: 'Старый вход' },
];

export function LoginPage() {
  const [loginMode, setLoginMode] = useState<LoginMode>('packer');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const authenticated = useAuthStore(isAuthenticated);
  const workspaceReady = useAuthStore(hasWorkspace);
  const notice = useAuthStore((state) => state.notice);
  const setNotice = useAuthStore((state) => state.setNotice);
  const loginAsPacker = useAuthStore((state) => state.loginAsPacker);
  const loginWithBusinessToken = useAuthStore((state) => state.loginWithBusinessToken);
  const selectBusiness = useAuthStore((state) => state.selectBusiness);
  const showToast = useToastStore((state) => state.showToast);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  if (authenticated && !busy) {
    return <Navigate to={workspaceReady ? '/' : '/select-business'} replace />;
  }

  const resetMessages = () => {
    setError(null);
    if (notice) setNotice(null);
  };

  const submitPacker = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetMessages();

    const trimmedLogin = login.trim();
    if (!trimmedLogin || !password) {
      setError('Введите логин и пароль');
      return;
    }

    setBusy(true);
    try {
      const session = await loginPacker({ login: trimmedLogin, password });
      const businesses = await getPackerBusinesses(session.token);

      if (!businesses.length) {
        setError('Нет магазинов, доступных этому сотруднику. Обратитесь к администратору.');
        return;
      }

      loginAsPacker(session.token, session.employee);
      // После смены токена кэш очищен — кладём уже загруженный список магазинов.
      queryClient.setQueryData(queryKeys.packerBusinesses(), businesses);
      setPassword('');

      if (businesses.length === 1) {
        selectBusiness(businesses[0]);
        showToast({
          type: 'success',
          title: 'Вход выполнен',
          message: businesses[0].name ?? undefined,
        });
        navigate('/', { replace: true });
      } else {
        showToast({ type: 'success', title: 'Вход выполнен', message: 'Выберите магазин' });
        navigate('/select-business', { replace: true });
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Не удалось войти',
      );
    } finally {
      setBusy(false);
    }
  };

  const submitToken = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetMessages();
    const trimmed = token.trim();

    if (!trimmed) {
      setError('Введите токен');
      return;
    }

    loginWithBusinessToken(trimmed);
    showToast({ type: 'success', title: 'Токен сохранен' });
    navigate('/', { replace: true });
  };

  const switchMode = (next: LoginMode) => {
    setLoginMode(next);
    setError(null);
  };

  const fieldError = error ? (
    <p id="login-error" role="alert" className="text-small text-bad">
      {error}
    </p>
  ) : null;

  return (
    <main className="telegram-safe-shell flex min-h-screen justify-center bg-bg px-6 pb-8 text-fg">
      <div className="flex w-full max-w-sm flex-col">
        <div className="flex flex-col gap-2.5 border-b border-line pb-7 pt-16 sm:pt-24">
          <span className="font-display text-[56px] font-medium leading-none">Naliv</span>
          <span className="label-text">Рабочее место комплектовщика</span>
        </div>

        {LEGACY_LOGIN_ENABLED ? (
          <div role="tablist" aria-label="Способ входа" className="mt-5 flex gap-6 border-b border-line">
            {LOGIN_TABS.map((tab) => {
              const selected = loginMode === tab.mode;
              return (
                <button
                  key={tab.mode}
                  type="button"
                  role="tab"
                  id={`login-tab-${tab.mode}`}
                  aria-selected={selected}
                  aria-controls={`login-panel-${tab.mode}`}
                  onClick={() => switchMode(tab.mode)}
                  className={`-mb-px h-touch border-b-2 text-body font-medium transition-colors ${
                    selected ? 'border-fg text-fg' : 'border-transparent text-fg-2 hover:text-fg'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {notice ? (
          <p role="status" className="mt-6 rounded-md bg-bad-bg px-3 py-2.5 text-sm text-bad">
            {notice}
          </p>
        ) : null}

        {loginMode === 'packer' || !LEGACY_LOGIN_ENABLED ? (
          <form
            id="login-panel-packer"
            role={LEGACY_LOGIN_ENABLED ? 'tabpanel' : undefined}
            aria-labelledby={LEGACY_LOGIN_ENABLED ? 'login-tab-packer' : undefined}
            onSubmit={(event) => void submitPacker(event)}
            noValidate
            className="flex flex-col gap-4 pt-7"
          >
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="login">
                Логин
              </label>
              <input
                id="login"
                value={login}
                onChange={(event) => {
                  setLogin(event.target.value);
                  setError(null);
                }}
                className="field w-full"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={busy}
                aria-invalid={error && !login.trim() ? true : undefined}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="password">
                Пароль
              </label>
              <div
                className="field flex items-center pr-0"
                data-invalid={error ? 'true' : undefined}
              >
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                  }}
                  className="min-w-0 flex-1 bg-transparent text-body-l outline-none"
                  autoComplete="current-password"
                  disabled={busy}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  aria-pressed={showPassword}
                  className="flex h-touch w-touch shrink-0 items-center justify-center text-fg-2 hover:text-fg"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldError}
            </div>

            <Button type="submit" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy ? 'Входим…' : 'Войти'}
            </Button>
          </form>
        ) : (
          <form
            id="login-panel-token"
            role="tabpanel"
            aria-labelledby="login-tab-token"
            onSubmit={submitToken}
            noValidate
            className="flex flex-col gap-4 pt-7"
          >
            <p className="text-body text-fg-2">
              Вход по токену магазина, как в прежнем приложении. Работает, пока у сотрудника нет
              логина и пароля.
            </p>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="token">
                Токен магазина
              </label>
              <input
                id="token"
                type="password"
                value={token}
                onChange={(event) => {
                  setToken(event.target.value);
                  setError(null);
                }}
                className="field w-full"
                placeholder="Вставьте токен"
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
              />
              {fieldError}
            </div>

            <Button type="submit" size="lg" className="mt-2 w-full">
              Войти
            </Button>
          </form>
        )}

        <div className="flex-1" />
        <p className="pt-10 text-small text-fg-2">
          Нет доступа или забыли пароль — обратитесь к администратору магазина.
        </p>
      </div>
    </main>
  );
}
