import { CheckCircle2, RefreshCw } from 'lucide-react';
import { COMPANY_META } from '../data/navigation.js';
import { PageHeader } from './PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from './StateViews.jsx';

/**
 * Lightweight application-shell view for each top-level section.
 * Displays real loading/empty/error states without fabricating dashboard data.
 */
export function SectionPlaceholder({
  section,
  data,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const Icon = section.icon;
  const recordCount = data?.counts?.[section.id] ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Icon}
        eyebrow={`${COMPANY_META.shortName} • ${section.eyebrow}`}
        title={section.label}
        description={section.description}
        accent={section.accent}
        badge={
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${section.accent.badge}`}
          >
            Shell Ready
          </span>
        }
        actions={
          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-navy-900 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh JSON</span>
          </button>
        }
      />

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty ? (
        <EmptyState
          icon={Icon}
          accent={section.accent}
          title={`${section.label} is awaiting verified filing data`}
          description={`The application shell for ${COMPANY_META.legalName} is initialized and connected to ${COMPANY_META.dataSourcePath}. Once real Indian company filing records are added, this section will render structured ${section.label.toLowerCase()} modules without any synthetic placeholders.`}
          action={
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Re-check data file</span>
            </button>
          }
        />
      ) : (
        <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-green"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-navy-900">
                Source records detected
              </h2>
              <p className="text-sm text-slate-600">
                Successfully loaded{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-800 border border-slate-200">
                  {COMPANY_META.dataSourcePath}
                </code>
                {section.id !== 'overview' && (
                  <>
                    {' '}
                    with <strong className="tabular-nums">{recordCount}</strong>{' '}
                    {section.label.toLowerCase()} record{recordCount === 1 ? '' : 's'} ready for visualization.
                  </>
                )}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Compact structural roadmap for this section (no fake figures) */}
      <section
        aria-label={`Planned modules for ${section.label}`}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-navy-900">
            Planned {section.label} modules
          </h2>
          <span className="text-xs font-medium text-slate-400">
            Architecture ready
          </span>
        </div>

        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {section.plannedModules.map((moduleTitle) => (
            <li
              key={moduleTitle}
              className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm text-slate-700"
            >
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${section.accent.dot}`}
                aria-hidden="true"
              />
              <span>{moduleTitle}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
