import { QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/auth';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
      refetchOnWindowFocus: true,
    },
  },
});

// Смена пользователя/режима/магазина: данные другого магазина в кэше не нужны.
useAuthStore.subscribe((state, previous) => {
  if (
    state.token !== previous.token ||
    state.mode !== previous.mode ||
    state.businessId !== previous.businessId
  ) {
    void queryClient.cancelQueries();
    queryClient.clear();
  }
});
