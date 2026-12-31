import {
  Building2,
  Calendar,
  Download,
  FlaskConical,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatIndianWords,
  formatLongDate,
} from '../../utils/overviewFormatters.js';

export function CompanyHero({
  companyInfo,
  coverageLabel,
  reportedYearsCount,
  missingYearsCount,
  totalFilings,
  isLoading,
  onRetry,
  onDownloadOriginal,
}) {
  const directors =
    companyInfo?.initialDirectors?.length > 0
      ? companyInfo.initialDirectors.join(' and ')
      : '—';

  return (
    <section className="relative overflow-hidden rounded-3xl border border-indigo-900/15 bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-800 p-6 text-white shadow-[0_18px_48px_-20px_rgba(15,29,61,0.55)] sm:p-8 lg:p-9">
      {/* Subtle decorative radial glows (static, zero distracting animation) */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-teal/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative space-y-6">
        {/* Top row: badges & utility actions */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-100 backdrop-blur-sm">
                <Building2 className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                Company Intelligence Profile
              </span>

              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-200 backdrop-blur-sm"
                title={companyInfo?.sourceNote ?? 'Fictional sample dataset'}
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                Fictional Sample Data
              </span>
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-[34px]">
              {companyInfo?.name ?? 'Tarangini Packaging Private Limited'}
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-indigo-100/85 sm:text-[15px]">
              Consolidated overview derived from{' '}
              <span className="font-semibold text-white tabular-nums">
                {totalFilings}
              </span>{' '}
              original MCA-style filing records across{' '}
              <span className="font-semibold text-white">{coverageLabel}</span>
              {missingYearsCount > 0 && (
                <span className="text-indigo-200">
                  {' '}
                  ({reportedYearsCount} reported, {missingYearsCount} missing year)
                </span>
              )}
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:pt-1">
            <button
              type="button"
              onClick={onRetry}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onDownloadOriginal}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 shadow-sm transition-colors hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Download className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
              <span>Original JSON</span>
            </button>
          </div>
        </div>

        {/* Bottom identity strip */}
        <dl className="grid grid-cols-1 gap-3 border-t border-white/15 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3.5 backdrop-blur-sm">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-indigo-200">
              <Calendar className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
              Incorporated
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-white">
              {formatLongDate(
                companyInfo?.incorporationDateParsed,
                companyInfo?.incorporationDateRaw ?? '—'
              )}
            </dd>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3.5 backdrop-blur-sm">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-indigo-200">
              <Wallet className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              Initial Capital
            </dt>
            <dd className="mt-1.5 text-sm font-semibold tabular-nums text-white">
              {formatIndianWords(companyInfo?.initialCapitalInr)}
            </dd>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3.5 backdrop-blur-sm">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-indigo-200">
              <Users className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
              Initial Directors
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-white">{directors}</dd>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3.5 backdrop-blur-sm">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-indigo-200">
              <Building2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Data Coverage
            </dt>
            <dd className="mt-1.5 text-sm font-semibold tabular-nums text-white">
              {coverageLabel}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
