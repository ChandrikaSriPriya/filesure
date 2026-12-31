import { Copy, FileEdit, ShieldAlert } from 'lucide-react';
import { formatIndianWords, formatLakhs } from '../../utils/overviewFormatters.js';

export function ResolutionHighlights({ dataQuality }) {
  if (!dataQuality) return null;

  const { duplicates = [], revisions = [], chronologyIssues = [] } = dataQuality;

  return (
    <section aria-labelledby="resolution-heading" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* 1. Duplicate resolution */}
      <article className="rounded-2xl border border-indigo-200/80 bg-indigo-50/45 p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 text-indigo-800">
          <Copy className="h-4 w-4" aria-hidden="true" />
          <h3 id="resolution-heading" className="text-sm font-bold">
            Duplicate Handling
          </h3>
        </div>
        {duplicates.length === 0 ? (
          <p className="mt-2.5 text-xs text-slate-600">No duplicate filing IDs detected.</p>
        ) : (
          duplicates.map((dup) => (
            <div key={dup.filingId} className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-700">
              <p>
                Filing <strong className="font-mono text-navy-900">{dup.filingId}</strong> appears{' '}
                <strong>{dup.count} times</strong> ({dup.isExactDuplicate ? 'exact duplicate' : 'conflicting duplicate'}).
              </p>
              <p>{dup.reason}</p>
              <p className="text-[11px] font-medium text-indigo-700">
                Both original records remain preserved in the Filings Explorer.
              </p>
            </div>
          ))
        )}
      </article>

      {/* 2. Revised accounts resolution */}
      <article className="rounded-2xl border border-purple-200/80 bg-purple-50/45 p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 text-purple-800">
          <FileEdit className="h-4 w-4" aria-hidden="true" />
          <h3 className="text-sm font-bold">Revised Accounts</h3>
        </div>
        {revisions.length === 0 ? (
          <p className="mt-2.5 text-xs text-slate-600">No revised financial statements detected.</p>
        ) : (
          revisions.map((rev) => (
            <div key={rev.financialYear} className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-700">
              <p>
                FY <strong>{rev.financialYear}</strong>: Revised{' '}
                <strong className="font-mono text-navy-900">{rev.primaryFilingId}</strong> selected over original{' '}
                <strong className="font-mono">{rev.originalFilingId}</strong>.
              </p>
              <div className="rounded-lg border border-purple-200/70 bg-white/80 px-3 py-2 text-[11px] tabular-nums">
                <div>
                  Revenue delta:{' '}
                  <strong className="text-emerald-700">
                    {rev.differences.revenueDiffInr >= 0 ? '+' : ''}
                    {formatLakhs(rev.differences.revenueDiffInr)}
                  </strong>{' '}
                  ({rev.differences.revenueDiffPct?.toFixed(2)}%)
                </div>
                <div>
                  Profit delta:{' '}
                  <strong className="text-brand-red">
                    {rev.differences.profitDiffInr >= 0 ? '+' : ''}
                    {formatLakhs(rev.differences.profitDiffInr)}
                  </strong>{' '}
                  ({rev.differences.profitDiffPct?.toFixed(2)}%)
                </div>
              </div>
            </div>
          ))
        )}
      </article>

      {/* 3. Chronology conflict */}
      <article className="rounded-2xl border border-orange-200/80 bg-orange-50/45 p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 text-orange-800">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <h3 className="text-sm font-bold">Chronology Verification</h3>
        </div>
        {chronologyIssues.length === 0 ? (
          <p className="mt-2.5 text-xs text-slate-600">No chronological conflicts detected.</p>
        ) : (
          chronologyIssues.map((c) => (
            <div
              key={`${c.repaymentFilingId}-${c.registrationFilingId}`}
              className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-700"
            >
              <p>
                Loan repayment <strong className="font-mono text-navy-900">{c.repaymentFilingId}</strong>{' '}
                ({formatIndianWords(c.amountInr)}, {c.lender}) is dated{' '}
                <strong>{c.daysBeforeRegistration} days before</strong> registration{' '}
                <strong className="font-mono text-navy-900">{c.registrationFilingId}</strong>.
              </p>
              <p className="text-[11px] font-medium text-orange-800">
                Marked for human review — neither record is assumed wrong or altered.
              </p>
            </div>
          ))
        )}
      </article>
    </section>
  );
}
