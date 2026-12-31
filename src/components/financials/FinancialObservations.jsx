import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

const TONE_MAP = {
  positive: {
    card: 'border-emerald-200/80 bg-emerald-50/40',
    icon: 'bg-emerald-100 text-emerald-700',
    badge: 'bg-emerald-100/80 text-emerald-800',
    Icon: CheckCircle2,
  },
  warning: {
    card: 'border-orange-200/80 bg-orange-50/45',
    icon: 'bg-orange-100 text-orange-700',
    badge: 'bg-orange-100/80 text-orange-800',
    Icon: AlertTriangle,
  },
  caution: {
    card: 'border-red-200/80 bg-red-50/40',
    icon: 'bg-red-100 text-brand-red',
    badge: 'bg-red-100/80 text-red-800',
    Icon: AlertTriangle,
  },
  info: {
    card: 'border-purple-200/80 bg-purple-50/40',
    icon: 'bg-purple-100 text-purple-700',
    badge: 'bg-purple-100/80 text-purple-800',
    Icon: Info,
  },
  neutral: {
    card: 'border-slate-200/80 bg-slate-50/60',
    icon: 'bg-slate-200/70 text-slate-700',
    badge: 'bg-slate-200/70 text-slate-700',
    Icon: TrendingUp,
  },
};

export function FinancialObservations({ businessInsights = [], healthDisclaimer }) {
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(businessInsights.map((b) => b.category)));
    return ['All', ...unique];
  }, [businessInsights]);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return businessInsights;
    return businessInsights.filter((b) => b.category === activeCategory);
  }, [businessInsights, activeCategory]);

  if (businessInsights.length === 0) return null;

  return (
    <section
      aria-labelledby="observations-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-700">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="observations-heading" className="text-base font-bold text-navy-900">
              Automatic Financial Observations
            </h2>
            <p className="text-xs text-slate-500">
              Plain-language findings generated deterministically from verified calculations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-navy-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {filtered.map((item) => {
          const style = TONE_MAP[item.tone] ?? TONE_MAP.neutral;
          const Icon = style.Icon;
          return (
            <article
              key={item.id}
              className={`rounded-xl border p-4 transition-shadow hover:shadow-sm ${style.card}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.icon}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-navy-900">
                      {item.title}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}
                    >
                      {item.category}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    {item.statement}
                  </p>
                  {item.affectedFilings?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.affectedFilings.map((fid) => (
                        <span
                          key={fid}
                          className="rounded border border-slate-200/90 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600"
                        >
                          {fid}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {healthDisclaimer && (
        <p className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2.5 text-[11px] leading-relaxed text-slate-600">
          {healthDisclaimer}
        </p>
      )}
    </section>
  );
}
