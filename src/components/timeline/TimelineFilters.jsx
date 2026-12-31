import { Filter, RotateCcw } from 'lucide-react';
import { TIMELINE_FILTER_OPTIONS } from '../../utils/timelineBuilder.js';

export function TimelineFilters({
  activeFilter,
  onSelectFilter,
  selectedCalendarYear,
  onSelectCalendarYear,
  selectedFy,
  onSelectFy,
  calendarYears,
  financialYears,
  countsByFilter,
  onReset,
}) {
  const hasActiveFilters =
    activeFilter !== 'all' ||
    selectedCalendarYear !== 'all' ||
    selectedFy !== 'all';

  return (
    <section
      aria-label="Timeline filters"
      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Category pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Filter:
          </span>
          {TIMELINE_FILTER_OPTIONS.map((opt) => {
            const active = activeFilter === opt.id;
            const count = countsByFilter?.[opt.id] ?? 0;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectFilter(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-navy-900 bg-navy-900 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-navy-900'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Year & FY dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="whitespace-nowrap">Filing year:</span>
            <select
              value={selectedCalendarYear}
              onChange={(e) => onSelectCalendarYear(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">All years</option>
              {calendarYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="whitespace-nowrap">FY:</span>
            <select
              value={selectedFy}
              onChange={(e) => onSelectFy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">All FYs</option>
              {financialYears.map((fy) => (
                <option key={fy} value={fy}>
                  {fy === 'null' ? 'No FY (null)' : `FY ${fy}`}
                </option>
              ))}
            </select>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
