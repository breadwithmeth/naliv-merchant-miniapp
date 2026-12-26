import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, RefreshCw, Search, Store } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPackerBusinesses } from '../api/auth';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { queryKeys } from '../lib/query';
import { useAuthStore } from '../store/auth';

const SEARCH_THRESHOLD = 6;

export function BusinessSelectPage() {
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const currentBusinessId = useAuthStore((state) => state.businessId);
  const employee = useAuthStore((state) => state.employee);
  const notice = useAuthStore((state) => state.notice);
  const selectBusiness = useAuthStore((state) => state.selectBusiness);
  const logout = useAuthStore((state) => state.logout);
  const [selectedId, setSelectedId] = useState<number | null>(currentBusinessId);

  const businessesQuery = useQuery({
    queryKey: queryKeys.packerBusinesses(),
    queryFn: () => getPackerBusinesses(),
    staleTime: 5 * 60_000,
  });

  const businesses = useMemo(() => businessesQuery.data ?? [], [businessesQuery.data]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return businesses;
    return businesses.filter((business) =>
      [business.name, business.address, business.id]
        .map((value) => String(value ?? '').toLowerCase())
        .join(' ')
        .includes(query),
    );
  }, [businesses, search]);

  const selected = businesses.find((business) => business.id === selectedId) ?? null;

  const confirm = () => {
    if (!selected) return;
    selectBusiness(selected);
    navigate('/', { replace: true });
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-[var(--app-viewport-height,100vh)] flex-col bg-bg pl-[var(--app-left-inset)] pr-[var(--app-right-inset)] text-fg">
      <header className="sticky top-0 z-20 border-b border-line bg-bg pt-[var(--app-top-inset)]">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2 py-2.5 pl-2 pr-2 sm:pl-4">
          <div className="flex min-w-0 items-center gap-1">
            {currentBusinessId !== null ? (
              <button
                type="button"
                onClick={() => navigate('/', { replace: true })}
                aria-label="Вернуться к заказам"
                className="flex h-touch w-touch items-center justify-center rounded-lg"
              >
                <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
              </button>
            ) : (
              <span className="w-2" />
            )}
            <span className="font-display text-[22px] font-semibold">Naliv</span>
          </div>
          <Button variant="ghost" className="min-h-touch px-3" onClick={handleLogout}>
            Выйти
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-[calc(96px+var(--app-bottom-inset))]">
        <div className="flex flex-col gap-2 pb-4 pt-6">
          <h1 className="page-title">Выберите магазин</h1>
          <p className="text-body text-fg-2">
            Показаны магазины, к которым вас привязал администратор. Сменить можно в
            настройках.
          </p>
          {employee ? (
            <p className="text-small text-fg-2">Сотрудник: {employee.name || employee.login}</p>
          ) : null}
        </div>

        {notice ? (
          <p role="status" className="mb-4 rounded-md bg-bad-bg px-3 py-2.5 text-sm text-bad">
            {notice}
          </p>
        ) : null}

        {businesses.length > SEARCH_THRESHOLD ? (
          <label className="field mb-4 flex cursor-text items-center gap-2">
            <Search className="h-[18px] w-[18px] shrink-0 text-fg-2" aria-hidden="true" />
            <span className="sr-only">Поиск магазина</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-body-l outline-none placeholder:text-fg-2"
              placeholder="Название или адрес"
            />
          </label>
        ) : null}

        {businessesQuery.isLoading ? <LoadingState label="Загрузка магазинов" /> : null}

        {businessesQuery.isError ? (
          <ErrorState
            message={businessesQuery.error.message}
            onRetry={() => void businessesQuery.refetch()}
          />
        ) : null}

        {businessesQuery.isSuccess && !businesses.length ? (
          <EmptyState
            title="Нет доступных магазинов"
            message="Обратитесь к администратору, чтобы вас привязали к магазину."
            icon={<Store />}
          />
        ) : null}

        {visible.length ? (
          <fieldset className="border-b border-line">
            <legend className="sr-only">Магазин</legend>
            {visible.map((business) => {
              const checked = business.id === selectedId;
              return (
                <label
                  key={business.id}
                  className="grid min-h-[52px] cursor-pointer grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-line py-4"
                >
                  <input
                    type="radio"
                    name="store"
                    value={business.id}
                    checked={checked}
                    onChange={() => setSelectedId(business.id)}
                    className="m-0 h-[22px] w-[22px] accent-accent"
                  />
                  <span className="min-w-0">
                    <span className="block text-body-l font-semibold">
                      {business.name || `Магазин #${business.id}`}
                    </span>
                    {business.address ? (
                      <span className="mt-0.5 block break-words text-sm text-fg-2">
                        {business.address}
                      </span>
                    ) : null}
                  </span>
                  {business.id === currentBusinessId ? (
                    <span className="text-small text-fg-2">текущий</span>
                  ) : (
                    <span />
                  )}
                </label>
              );
            })}
          </fieldset>
        ) : null}

        {businesses.length > 0 && !visible.length ? (
          <EmptyState
            title="Ничего не найдено"
            message="Измените поисковый запрос."
            icon={<Search />}
          />
        ) : null}

        {businessesQuery.isSuccess ? (
          <div className="mt-4 flex justify-center">
            <Button
              variant="ghost"
              onClick={() => void businessesQuery.refetch()}
              disabled={businessesQuery.isFetching}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Обновить список
            </Button>
          </div>
        ) : null}
      </main>

      {businesses.length ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface-1 pb-[var(--app-bottom-inset)] pl-[var(--app-left-inset)] pr-[var(--app-right-inset)]">
          <div className="mx-auto max-w-xl px-4 pb-4 pt-3">
            <Button size="lg" className="w-full" disabled={!selected} onClick={confirm}>
              Продолжить
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
