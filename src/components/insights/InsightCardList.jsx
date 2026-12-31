import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';

const SEVERITY_STYLE = {
  Critical: {
    pill: 'border-red-200 bg-red-50 text-red-700',
    border: 'border-l-brand-red',
    Icon: AlertOctagon,
  },
  High: {
    pill: 'border-orange-200 bg-orange-50 text-orange-800',
    border: 'border-l-brand-orange',
    Icon: AlertTriangle,
  },
  Medium: {
    pill: 'border-amber-200 bg-amber-50 text-amber-800',
    border: 'border-l-amber-500',
    Icon: ShieldAlert,
  },
  Low: {
    pill: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    border: 'border-l-indigo-500',
    Icon: Info,
  },
};

export function InsightCardList({ insights = [] }) {
  const [severityFilter, setSeverityFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [query, setQuery] = useState('');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(insights.map((i) => i.category)))],
    [insights]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return insights.filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (reviewOnly && !item.requiresHumanReview) return false;
      if (q) {
        const hay = [
          item.title,
          item.description,
          item.category,
          item.actionTaken,
          ...(item.affectedFilings ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [insights, severityFilter, categoryFilter, reviewOnly, query]);

  const hasFilters =
    severityFilter !== 'All' ||
    categoryFilter !== 'All' ||
    reviewOnly ||
    query.trim() !== '';

  function reset() {
    setSeverityFilter('All');
    setCategoryFilter('All');
    setReviewOnly(false);
    setQuery('');
  }

  return (
    <section
      aria-labelledby="insights-register-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="insights-register-heading" className="text-base font-bold text-navy-900">
            Structured Data-Quality &amp; Anomaly Register ({filtered.length}/{insights.length})
          </h2>
          <p className="text-xs text-slate-500">
            Every warning explains affected filings, automated action taken, and recommended human check—anomalies are never labeled fraud.
          </p>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search issue or filing ID…"
            aria-label="Search data quality issues"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-navy-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Critical', 'High', 'Medium', 'Low'].map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                severityFilter === sev
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-navy-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All categories' : cat}
            </option>
          ))}
        </select>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={reviewOnly}
            onChange={(e) => setReviewOnly(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Human review only</span>
        </label>

        {hasFilters && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Insight cards */}
      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
          <CheckCircle2 className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-navy-900">
            No issues match your current filters
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Reset filters to view all detected data-quality and anomaly items.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3.5">
          {filtered.map((item) => {
            const style = SEVERITY_STYLE[item.severity] ?? SEVERITY_STYLE.Low;
            const Icon = style.Icon;

            return (
              <article
                key={item.id}
                className={`rounded-xl border border-slate-200/80 border-l-4 bg-slate-50/45 p-4 transition-colors hover:bg-white ${style.border}`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${style.pill}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-navy-900">{item.title}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.pill}`}
                        >
                          {item.severity}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {item.category}
                        </span>
                        {item.requiresHumanReview && (
                          <span className="rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                            Review required
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {item.affectedFilings?.length > 0 && (
                    <div className="flex flex-wrap gap-1 sm:justify-end">
                      {item.affectedFilings.map((fid) => (
                        <span
                          key={fid}
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600"
                        >
                          {fid}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  {item.description}
                </p>

                <dl className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/70 bg-white p-3 text-[11px] sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-slate-400">
                      Action taken
                    </dt>
                    <dd className="mt-0.5 leading-relaxed text-slate-700">
                      {item.actionTaken}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wider text-slate-400">
                      Recommended verification
                    </dt>
                    <dd className="mt-0.5 leading-relaxed text-slate-700">
                      {item.recommendation}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
