import { BookOpenCheck, Info } from 'lucide-react';

const DOT_TONE = {
  indigo: 'bg-indigo-600',
  teal: 'bg-brand-teal',
  purple: 'bg-brand-purple',
  emerald: 'bg-brand-green',
};

const LABEL_TONE = {
  indigo: 'text-indigo-700 bg-indigo-50 border-indigo-200/80',
  teal: 'text-teal-700 bg-teal-50 border-teal-200/80',
  purple: 'text-purple-700 bg-purple-50 border-purple-200/80',
  emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
};

export function PerformanceSummary({ paragraphs = [], disclaimer }) {
  if (paragraphs.length === 0) return null;

  return (
    <section
      aria-labelledby="performance-summary-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2
            id="performance-summary-heading"
            className="text-base font-bold text-navy-900"
          >
            Business Performance Summary
          </h2>
          <p className="text-xs text-slate-500">
            Generated deterministically from verified filing figures
          </p>
        </div>
      </div>

      <div className="mt-5 flex-1 space-y-4">
        {paragraphs.map((item) => (
          <div key={item.id} className="space-y-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${LABEL_TONE[item.tone] ?? LABEL_TONE.indigo}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${DOT_TONE[item.tone] ?? DOT_TONE.indigo}`}
                aria-hidden="true"
              />
              {item.label}
            </span>
            <p className="text-sm leading-relaxed text-slate-700">{item.text}</p>
          </div>
        ))}
      </div>

      {disclaimer && (
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{disclaimer}</span>
        </div>
      )}
    </section>
  );
}
