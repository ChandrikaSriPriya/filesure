import { Calendar, Coins, Hash, Info, Layers } from 'lucide-react';
import { formatINR } from '../../utils/financialMetrics.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { OriginalFilingToggle } from './OriginalFilingToggle.jsx';

export function FundraisingCard({ allotments = [] }) {
  return (
    <section
      aria-labelledby="fundraising-heading"
      className="flex h-full flex-col rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/60 p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-emerald-100 pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-100 text-emerald-700">
          <Coins className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="fundraising-heading" className="text-base font-bold text-navy-900">
            Fundraising &amp; Capital
          </h2>
          <p className="text-xs text-slate-600">
            Equity share allotment records
          </p>
        </div>
      </div>

      <div className="mt-5 flex-1 space-y-4">
        {allotments.length === 0 ? (
          <p className="text-sm text-slate-500">No share allotment filings available.</p>
        ) : (
          allotments.map((item) => {
            const impliedPrice =
              typeof item.capitalRaisedInr === 'number' &&
              typeof item.shares === 'number' &&
              item.shares > 0
                ? item.capitalRaisedInr / item.shares
                : null;

            return (
              <article
                key={item.filingId}
                className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                    Share Allotment
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    <Hash className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    {item.filingId}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Amount Raised
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-emerald-800">
                    {formatINR(item.capitalRaisedInr)}
                  </div>
                  <p className="text-xs font-medium text-emerald-700">
                    {formatIndianWords(item.capitalRaisedInr)}
                  </p>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/90 px-3.5 py-2.5">
                    <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <Layers className="h-3 w-3" aria-hidden="true" />
                      Shares Allotted
                    </dt>
                    <dd className="mt-1 text-sm font-bold tabular-nums text-navy-900">
                      {typeof item.shares === 'number'
                        ? item.shares.toLocaleString('en-IN')
                        : '—'}
                    </dd>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/90 px-3.5 py-2.5">
                    <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      Filing Date
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-navy-900">
                      {item.filedDisplay}
                    </dd>
                  </div>
                </dl>

                {impliedPrice !== null && (
                  <p className="mt-3 text-[11px] text-slate-500">
                    Implied value per share (derived: amount ÷ shares):{' '}
                    <strong className="tabular-nums text-slate-700">
                      {formatINR(impliedPrice)}
                    </strong>
                  </p>
                )}

                <div className="mt-3">
                  <OriginalFilingToggle
                    label={`Inspect ${item.form} (${item.filingId})`}
                    payload={item.raw}
                  />
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-white/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>
          This share allotment figure does not necessarily represent the company&apos;s current paid-up capital. Verify the latest SH-7 / PAS-3 and balance sheet disclosures.
        </span>
      </div>
    </section>
  );
}
