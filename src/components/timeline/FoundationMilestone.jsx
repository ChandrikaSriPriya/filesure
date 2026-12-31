import { Building2, Calendar, Users, Wallet } from 'lucide-react';
import {
  formatIndianWords,
  formatLongDate,
} from '../../utils/overviewFormatters.js';

export function FoundationMilestone({ companyInfo }) {
  if (!companyInfo?.name) return null;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-indigo-900/15 bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-800 p-6 text-white shadow-[0_16px_40px_-18px_rgba(15,29,61,0.5)] sm:p-7">
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-teal/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-teal-300">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-teal-300/30 bg-teal-400/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-200">
                Foundation Milestone
              </span>
              {companyInfo.incorporationFilingId && (
                <span className="rounded border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-100">
                  {companyInfo.incorporationFilingId}
                </span>
              )}
            </div>
            <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">
              {companyInfo.name}
            </h2>
            <p className="text-xs leading-relaxed text-indigo-100/85 sm:text-sm">
              Where the corporate record begins — initial incorporation details preserved directly from MCA-style filing records.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:shrink-0">
          <div className="rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3">
            <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
              <Calendar className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
              Incorporated
            </dt>
            <dd className="mt-1 text-sm font-bold text-white whitespace-nowrap">
              {formatLongDate(
                companyInfo.incorporationDateParsed,
                companyInfo.incorporationDateRaw ?? '—'
              )}
            </dd>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3">
            <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
              <Wallet className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              Initial Capital
            </dt>
            <dd className="mt-1 text-sm font-bold tabular-nums text-white whitespace-nowrap">
              {formatIndianWords(companyInfo.initialCapitalInr)}
            </dd>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.08] px-4 py-3">
            <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
              <Users className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
              Initial Directors
            </dt>
            <dd className="mt-1 text-xs font-bold leading-snug text-white">
              {companyInfo.initialDirectors.join(', ') || '—'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
