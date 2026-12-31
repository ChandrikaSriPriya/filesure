import { BookOpen } from 'lucide-react';

const TONE_PILL = {
  navy: 'bg-slate-100 text-navy-900 border-slate-200',
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-200',
  purple: 'bg-purple-50 text-purple-800 border-purple-200',
};

export function CompanyStorySummary({ beats = [] }) {
  if (beats.length === 0) return null;

  return (
    <section
      aria-labelledby="story-summary-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="story-summary-heading" className="text-base font-bold text-navy-900">
            Company Story Summary
          </h2>
          <p className="text-xs text-slate-500">
            Strictly derived from recorded filings — no inferred business motives
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {beats.map((beat) => (
          <div
            key={beat.label}
            className="rounded-xl border border-slate-100 bg-slate-50/75 p-4"
          >
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${TONE_PILL[beat.tone] ?? TONE_PILL.indigo}`}
            >
              {beat.label}
            </span>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
              {beat.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
