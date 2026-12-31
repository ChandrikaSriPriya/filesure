import {
  Award,
  Building2,
  Coins,
  FileEdit,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';

const ICON_MAP = {
  building: Building2,
  wallet: Wallet,
  coins: Coins,
  users: Users,
  fileEdit: FileEdit,
  trendingUp: TrendingUp,
  award: Award,
};

const TONE_MAP = {
  indigo: {
    icon: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    date: 'bg-indigo-50 text-indigo-700',
    hover: 'hover:border-indigo-200',
  },
  navy: {
    icon: 'bg-slate-100 text-navy-900 border-slate-200',
    date: 'bg-slate-100 text-navy-800',
    hover: 'hover:border-slate-300',
  },
  teal: {
    icon: 'bg-teal-50 text-teal-700 border-teal-200/80',
    date: 'bg-teal-50 text-teal-700',
    hover: 'hover:border-teal-200',
  },
  purple: {
    icon: 'bg-purple-50 text-purple-700 border-purple-200/80',
    date: 'bg-purple-50 text-purple-700',
    hover: 'hover:border-purple-200',
  },
  orange: {
    icon: 'bg-orange-50 text-orange-700 border-orange-200/80',
    date: 'bg-orange-50 text-orange-700',
    hover: 'hover:border-orange-200',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    date: 'bg-emerald-50 text-emerald-700',
    hover: 'hover:border-emerald-200',
  },
};

export function CompanyHighlights({ highlights = [] }) {
  if (highlights.length === 0) return null;

  return (
    <section
      aria-labelledby="highlights-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="highlights-heading"
              className="text-base font-bold text-navy-900"
            >
              Company Highlights
            </h2>
            <p className="text-xs text-slate-500">
              Key verified milestones drawn directly from filing records
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-400 tabular-nums">
          {highlights.length} milestones
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {highlights.map((item) => {
          const Icon = ICON_MAP[item.iconKey] ?? Sparkles;
          const tone = TONE_MAP[item.accent] ?? TONE_MAP.indigo;

          return (
            <article
              key={item.id}
              className={`group flex flex-col rounded-xl border border-slate-200/75 bg-slate-50/50 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white hover:shadow-sm ${tone.hover}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${tone.icon}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${tone.date}`}
                >
                  {item.dateLabel}
                </span>
              </div>

              <h3 className="mt-3 text-sm font-semibold leading-snug text-navy-900">
                {item.title}
              </h3>

              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>

              {item.filingIds?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/60 pt-2.5">
                  {item.filingIds.map((id) => (
                    <span
                      key={id}
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
