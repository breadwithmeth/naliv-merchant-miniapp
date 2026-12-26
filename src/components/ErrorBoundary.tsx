import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';

type ErrorBoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="telegram-safe-shell flex min-h-screen items-center justify-center bg-bg px-4 py-8 text-fg">
        <section role="alert" className="w-full max-w-xl border-t-2 border-bad pt-4">
          <p className="label-text">Ошибка интерфейса</p>
          <h1 className="mt-2 font-display text-[32px] font-medium leading-tight">
            Экран не смог отрисоваться
          </h1>
          <p className="mt-3 text-body text-fg-2">
            Обновите приложение. Если ошибка повторится, передайте разработчику
            текст ниже.
          </p>
          <pre className="mt-4 max-h-48 overflow-auto rounded-md bg-surface-2 p-3 font-mono text-xs text-fg-2">
            {this.state.error.message}
          </pre>
          <Button size="lg" className="mt-5 w-full sm:w-auto" onClick={() => window.location.reload()}>
            Обновить приложение
          </Button>
        </section>
      </main>
    );
  }
}
