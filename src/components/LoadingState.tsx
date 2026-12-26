export function LoadingState({ label = 'Загрузка данных' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-56 items-center justify-center gap-3 text-small text-fg-2"
    >
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-fg-2 border-t-transparent"
        aria-hidden="true"
      />
      {label}
    </div>
  );
}
