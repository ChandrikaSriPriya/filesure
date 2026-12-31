import { AlertCircle, FolderOpen, RefreshCw } from 'lucide-react';

/**
 * Realistic skeleton placeholder rendered while /company-data.json is loading.
 */
export function LoadingState({ message = 'Loading company filing records…' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-6"
    >
      <span className="sr-only">{message}</span>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)]"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="h-8 w-8 rounded-lg bg-slate-100" />
            </div>
            <div className="mt-4 h-6 w-32 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-44 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)]">
        <div className="h-4 w-48 rounded bg-slate-200" />
        <div className="mt-3 h-3 w-full max-w-xl rounded bg-slate-100" />
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-14 rounded-xl bg-slate-100" />
          <div className="h-14 rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

/**
 * Empty state shown when /company-data.json has no populated filing records yet.
 */
export function EmptyState({
  icon: Icon = FolderOpen,
  title = 'No filing records loaded yet',
  description = 'Place verified Indian company filing records inside public/company-data.json to populate this view. No synthetic financial figures are displayed.',
  accent,
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/90 px-6 py-12 text-center shadow-[var(--shadow-card)] sm:px-10 sm:py-14">
      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${accent?.bg ?? 'bg-indigo-50'} ${accent?.border ?? 'border-indigo-200/80'} ${accent?.text ?? 'text-indigo-700'}`}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>

      <h2 className="mt-5 text-lg font-semibold text-navy-900">{title}</h2>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
        {description}
      </p>

      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

/**
 * Error state with contextual message and retry control.
 */
export function ErrorState({
  title = 'Unable to load company data',
  message = 'Please verify that public/company-data.json exists and contains valid JSON.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50/70 p-6 shadow-[var(--shadow-card)] sm:p-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-brand-red">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-red-950">{title}</h2>
            <p className="text-sm leading-relaxed text-red-800/90">{message}</p>
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
      </div>
    </div>
  );
}
