import {
  ArrowUpRight,
  FileText,
  History,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';

const NAV_CARDS = [
  {
    id: 'financials',
    targetSection: 'financials',
    title: 'Financial Performance',
    description: 'Revenue, profit/loss, margins, and multi-year normalized comparisons.',
    icon: TrendingUp,
    accent: 'bg-teal-50 text-teal-700 border-teal-200/80',
    hoverBorder: 'hover:border-teal-300',
  },
  {
    id: 'timeline',
    targetSection: 'timeline',
    title: 'Company Timeline',
    description: 'Chronological view of incorporation, capital raises, loans, and filings.',
    icon: History,
    accent: 'bg-purple-50 text-purple-700 border-purple-200/80',
    hoverBorder: 'hover:border-purple-300',
  },
  {
    id: 'management',
    targetSection: 'management',
    title: 'Management Changes',
    description: 'Director appointments, exits, and annual shareholder disclosures.',
    icon: Users,
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    hoverBorder: 'hover:border-indigo-300',
  },
  {
    id: 'insights',
    targetSection: 'insights',
    title: 'Data Quality & Insights',
    description: 'Duplicate checks, revisions, missing FY gaps, anomalies, and chronology alerts.',
    icon: Sparkles,
    accent: 'bg-orange-50 text-orange-700 border-orange-200/80',
    hoverBorder: 'hover:border-orange-300',
  },
  {
    id: 'filings',
    targetSection: 'filings',
    title: 'Original Filings',
    description: 'Inspect complete untouched MCA-style source records and raw JSON.',
    icon: FileText,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    hoverBorder: 'hover:border-emerald-300',
  },
];

export function QuickNavGrid({ onSelectSection, counts }) {
  const countMap = {
    financials: counts?.financials ? `${counts.financials} accounts filings` : null,
    timeline: counts?.timeline ? `${counts.timeline} dated events` : null,
    management: counts?.management ? `${counts.management} governance records` : null,
    insights: counts?.insights ? `${counts.insights} detected items` : null,
    filings: counts?.filings ? `${counts.filings} original records` : null,
  };

  return (
    <section aria-labelledby="quick-nav-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 id="quick-nav-heading" className="text-base font-bold text-navy-900">
            Explore Intelligence Sections
          </h2>
          <p className="text-xs text-slate-500">
            Jump directly into detailed financial, governance, and compliance views
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {NAV_CARDS.map((card) => {
          const Icon = card.icon;
          const metaLabel = countMap[card.id];

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectSection?.(card.targetSection)}
              className={`group flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[var(--shadow-card)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${card.hoverBorder}`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.accent}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-slate-300 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-navy-900"
                  aria-hidden="true"
                />
              </div>

              <h3 className="mt-3 text-sm font-bold text-navy-900">
                {card.title}
              </h3>

              <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">
                {card.description}
              </p>

              {metaLabel && (
                <span className="mt-3 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                  {metaLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
