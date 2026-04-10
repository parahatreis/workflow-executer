type Props = {
  message: string;
  onDismiss?: () => void;
  className?: string;
};

export function ErrorBanner({ message, onDismiss, className = '' }: Props) {
  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 ${className}`}
    >
      <span className="min-w-0 flex-1">{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md px-2 py-1 text-red-800 underline decoration-red-300 underline-offset-2 transition hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label="Dismiss error"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
