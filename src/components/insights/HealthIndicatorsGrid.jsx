import { Activity, Info } from 'lucide-react';

const TONE_MAP = {
  positive: 'border-emerald-200/80 bg-emerald-50/45 text-emerald-800',
  warning: 'border-orange-200/80 bg-orange-50/45 text-orange-800',
  caution: 'border-red-200/80 bg-red-50/45 text-red-800',
  neutral: 'border-slate-200/80 bg-slate-50/75 text-slate-700',
};

const INDICATOR_LABELS = {
  revenuePerformance: 'Revenue Performance',
  profitability: 'Profitability',
  profitMargin: 'Profit Margin',
  revenueConsistency: 'Revenue Consistency',
  financialVolatility: 'Financial Volatility',
  growthDirection: 'Growth Direction',
};

export function HealthIndicatorsGrid({ healthIndicators }) {
  if (!healthIndicators) return null;

  const entries = Object.entries(INDICATOR_LABELS).filter(
    ([key]) => healthIndicators[key]
  );

  return (
    <section
      aria-labelledby="indicators-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200/80 bg-teal-50 text-teal-700">
          <Activity className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="indicators-heading" className="text-base font-bold text-navy-900">
            Rule-Based Financial Indicators
          </h2>
          <p className="text-xs text-slate-500">
            Transparent classifications derived solely from reported revenue and profit/loss
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(([key, title]) => {
          const item = healthIndicators[key];
          return (
            <article
              key={key}
              className={`rounded-xl border p-4 ${TONE_MAP[item.tone] ?? TONE_MAP.neutral}`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                {title}
              </div>
              <div className="mt-1 text-sm font-bold text-navy-900">
                {item.label}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>
            </article>
          );
        })}
      </div>

      {healthIndicators.disclaimer && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{healthIndicators.disclaimer}</span>
        </div>
      )}
    </section>
  );
}
