import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Coins,
  FileEdit,
  FileWarning,
  Landmark,
  TrendingUp,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { CATEGORY_META } from '../../utils/timelineBuilder.js';
import { formatIndianWords, formatLakhs } from '../../utils/overviewFormatters.js';

function getEventIcon(event) {
  if (event.form === 'Director left') return UserMinus;
  if (event.form === 'Director joined') return UserPlus;
  switch (event.category) {
    case 'formation':
      return Building2;
    case 'financial':
      return TrendingUp;
    case 'revised':
      return FileEdit;
    case 'management':
      return Users;
    case 'fundraising':
      return Coins;
    case 'loans':
      return Landmark;
    case 'shareholders':
      return Users;
    case 'missing':
      return FileWarning;
    default:
      return Calendar;
  }
}

const WARNING_BADGE = {
  Critical: 'border-red-200 bg-red-50 text-red-700',
  High: 'border-orange-200 bg-orange-50 text-orange-800',
  Medium: 'border-purple-200 bg-purple-50 text-purple-800',
  Low: 'border-slate-200 bg-slate-100 text-slate-600',
};

export function TimelineEventCard({ event, side = 'left' }) {
  const [expanded, setExpanded] = useState(false);
  const meta = CATEGORY_META[event.category] ?? CATEGORY_META.corporate;
  const Icon = getEventIcon(event);

  return (
    <article
      className={`group relative rounded-2xl border border-slate-200/80 border-l-4 bg-white p-5 shadow-[var(--shadow-card)] transition-all duration-150 hover:shadow-md ${meta.borderClass} ${
        event.isMajorMilestone ? 'ring-1 ring-indigo-100' : ''
      } ${event.isMissingGapMarker ? 'border-dashed bg-amber-50/40' : ''}`}
      data-side={side}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.iconBgClass}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>

              {event.financialYear && (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-indigo-700">
                  FY {event.financialYear}
                </span>
              )}

              {event.filingId && (
                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {event.filingId}
                </span>
              )}
            </div>

            <h3 className="text-sm font-bold leading-snug text-navy-900 sm:text-[15px]">
              {event.title}
            </h3>
          </div>
        </div>
      </div>

      {/* Explicit filing date separated cleanly from FY */}
      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <span>
          {event.isMissingGapMarker
            ? `Expected period: FY ${event.financialYear} — ${event.filedDisplay}`
            : `Filed on ${event.filedDisplay}`}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
        {event.summary}
      </p>

      {/* Compact key figures */}
      {event.metrics?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {event.metrics.map((m) => (
            <div
              key={`${event.key}-${m.label}`}
              className="rounded-lg border border-slate-200/75 bg-slate-50/90 px-2.5 py-1.5 text-xs"
            >
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                {m.label}
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  m.tone === 'loss'
                    ? 'text-brand-red'
                    : m.tone === 'profit'
                      ? 'text-emerald-700'
                      : 'text-navy-900'
                }`}
              >
                {m.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Revised filing comparison box */}
      {event.revisionInfo && (
        <div className="mt-3.5 rounded-xl border border-purple-200/80 bg-purple-50/60 p-3 text-xs">
          <div className="font-semibold text-purple-900">
            Original ({event.revisionInfo.originalFilingId}) vs Revised ({event.revisionInfo.primaryFilingId})
          </div>
          <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
            <div className="text-purple-800">
              Revenue:{' '}
              <span className="tabular-nums">
                {formatIndianWords(event.revisionInfo.originalRevenueInr, { short: true })} →{' '}
                <strong>{formatIndianWords(event.revisionInfo.revisedRevenueInr, { short: true })}</strong>
              </span>{' '}
              <span className="font-semibold text-emerald-700">
                (+{formatLakhs(event.revisionInfo.revenueDiffInr, { short: true })})
              </span>
            </div>
            <div className="text-purple-800">
              Profit:{' '}
              <span className="tabular-nums">
                {formatLakhs(event.revisionInfo.originalProfitInr, { short: true })} →{' '}
                <strong>{formatLakhs(event.revisionInfo.revisedProfitInr, { short: true })}</strong>
              </span>{' '}
              <span className="font-semibold text-brand-red">
                ({formatLakhs(event.revisionInfo.profitDiffInr, { short: true })})
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Data-quality / chronology / duplicate badges */}
      {event.warnings?.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {event.warnings.map((w, idx) => (
              <span
                key={`${event.key}-w-${idx}`}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WARNING_BADGE[w.severity] ?? WARNING_BADGE.Low}`}
                title={w.detail}
              >
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {w.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Expandable original filing details */}
      {event.raw && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:text-navy-900 focus:outline-none focus-visible:underline"
          >
            <span>View Original Filing Details</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {expanded && (
            <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-navy-950 p-3">
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">
                {JSON.stringify(event.raw, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
