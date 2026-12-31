import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Info,
  ShieldAlert,
} from 'lucide-react';

const SEVERITY_BADGE = {
  Critical: {
    pill: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-brand-red',
    icon: AlertOctagon,
  },
  High: {
    pill: 'bg-orange-50 text-orange-800 border-orange-200',
    dot: 'bg-brand-orange',
    icon: AlertTriangle,
  },
  Medium: {
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    icon: ShieldAlert,
  },
  Low: {
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
    icon: Info,
  },
};

// Priority insight IDs to surface the most relevant executive alerts first
const PRIORITY_ORDER = [
  'anom_rev_drop_2023-24',
  'chron_loan_seq_S1190_S1102',
  'missing_fy_2020-21',
  'dup_filing_S1081',
  'rev_statement_2021-22',
];

function selectPreviewAlerts(insights = [], limit = 5) {
  const byId = new Map(insights.map((item) => [item.id, item]));
  const picked = [];
  const usedIds = new Set();

  for (const id of PRIORITY_ORDER) {
    if (byId.has(id) && picked.length < limit) {
      picked.push(byId.get(id));
      usedIds.add(id);
    }
  }

  for (const item of insights) {
    if (picked.length >= limit) break;
    if (!usedIds.has(item.id) && item.severity !== 'Low') {
      picked.push(item);
      usedIds.add(item.id);
    }
  }

  return picked;
}

export function AlertsPreview({ dataQuality, onOpenInsights }) {
  if (!dataQuality) return null;

  const { summary, insights } = dataQuality;
  const previewAlerts = selectPreviewAlerts(insights, 5);
  const { severityCounts } = summary;

  return (
    <section
      aria-labelledby="alerts-preview-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-brand-red">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="alerts-preview-heading"
              className="text-base font-bold text-navy-900"
            >
              Important Alerts
            </h2>
            <p className="text-xs text-slate-500">
              <strong className="tabular-nums text-navy-900">
                {summary.totalInsightsCount}
              </strong>{' '}
              detected issues &amp; notes ({summary.humanReviewRequiredCount}{' '}
              flagged for review)
            </p>
          </div>
        </div>
      </div>

      {/* Severity summary pills */}
      <div className="mt-4 flex flex-wrap gap-2">
        {['Critical', 'High', 'Medium', 'Low'].map((sev) => {
          const style = SEVERITY_BADGE[sev];
          return (
            <span
              key={sev}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${style.pill}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
                aria-hidden="true"
              />
              <span>{sev}</span>
              <span className="tabular-nums opacity-80">
                {severityCounts[sev] ?? 0}
              </span>
            </span>
          );
        })}
      </div>

      {/* Prioritized preview list */}
      <ul className="mt-4 flex-1 space-y-2.5">
        {previewAlerts.map((alert) => {
          const style = SEVERITY_BADGE[alert.severity] ?? SEVERITY_BADGE.Low;
          const Icon = style.icon;
          return (
            <li
              key={alert.id}
              className="flex items-start gap-3 rounded-xl border border-slate-200/75 bg-slate-50/70 p-3 transition-colors hover:bg-white hover:border-slate-300"
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${style.pill}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <p className="text-xs font-semibold leading-snug text-navy-900 sm:text-[13px]">
                    {alert.title}
                  </p>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.pill}`}
                  >
                    {alert.severity}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                  {alert.actionTaken}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={onOpenInsights}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 sm:text-sm"
      >
        <span>Open Full Data Quality &amp; Insights</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
}
