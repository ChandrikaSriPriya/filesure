import { AlertTriangle, Calendar, Landmark } from 'lucide-react';
import { formatINR } from '../../utils/financialMetrics.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { OriginalFilingToggle } from './OriginalFilingToggle.jsx';

function LoanRecordCard({ record, kind }) {
  const isRepaid = kind === 'repaid';
  return (
    <article
      className={`rounded-2xl border p-4 ${
        isRepaid
          ? 'border-orange-200/80 bg-orange-50/40'
          : 'border-slate-200/80 bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
            isRepaid
              ? 'border-orange-200 bg-orange-100/80 text-orange-800'
              : 'border-indigo-200 bg-indigo-50 text-indigo-800'
          }`}
        >
          {record.form}
        </span>
        <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
          {record.filingId}
        </span>
      </div>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-slate-500">Lender</dt>
          <dd className="font-semibold text-navy-900">{record.lender ?? '—'}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-slate-500">Amount</dt>
          <dd className="font-display text-sm font-bold tabular-nums text-navy-900">
            {formatIndianWords(record.amountInr)}{' '}
            <span className="text-[11px] font-normal text-slate-500">
              ({formatINR(record.amountInr)})
            </span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500">Filing date</dt>
          <dd className="inline-flex items-center gap-1 font-semibold text-navy-900">
            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>{record.filedDisplay}</span>
          </dd>
        </div>
      </dl>

      <div className="mt-3">
        <OriginalFilingToggle
          label={`Inspect Original Record (${record.filingId})`}
          payload={record.raw}
        />
      </div>
    </article>
  );
}

export function LoanRecordsPanel({
  loansRegistered = [],
  loansRepaid = [],
  chronologyWarnings = [],
}) {
  return (
    <section
      aria-labelledby="loans-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-200/80 bg-orange-50 text-orange-700">
          <Landmark className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="loans-heading" className="text-base font-bold text-navy-900">
            Loan Information &amp; Charge Records
          </h2>
          <p className="text-xs text-slate-500">
            Unmodified borrowing and repayment filings
          </p>
        </div>
      </div>

      {/* Prominent chronology inconsistency warning */}
      {chronologyWarnings.length > 0 && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50/85 p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-red"
              aria-hidden="true"
            />
            <div className="space-y-1 text-xs leading-relaxed text-red-950">
              <p className="font-bold">Chronological Inconsistency Warning</p>
              {chronologyWarnings.map((w) => (
                <p key={`${w.repaymentFilingId}-${w.registrationFilingId}`}>
                  Repayment filing{' '}
                  <strong className="font-mono">{w.repaymentFilingId}</strong> (
                  {formatIndianWords(w.amountInr)}, {w.lender}) is dated{' '}
                  <strong>{w.daysBeforeRegistration} days before</strong>{' '}
                  registration filing{' '}
                  <strong className="font-mono">{w.registrationFilingId}</strong>.
                  These records are <strong>not</strong> presented as a confirmed
                  borrowing-and-repayment cycle—verify original CHG-1 / CHG-4 documents.
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {loansRegistered.map((rec) => (
          <LoanRecordCard key={rec.filingId} record={rec} kind="registered" />
        ))}
        {loansRepaid.map((rec) => (
          <LoanRecordCard key={rec.filingId} record={rec} kind="repaid" />
        ))}
      </div>
    </section>
  );
}
