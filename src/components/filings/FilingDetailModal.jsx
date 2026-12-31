import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  X,
} from 'lucide-react';

export function FilingDetailModal({ filing, onClose }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!filing) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filing, onClose]);

  if (!filing) return null;

  const jsonText = JSON.stringify(filing.raw, null, 2);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be restricted in some contexts
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-navy-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="filing-detail-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-navy-900">
                {filing.filingId}
              </span>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                {filing.form}
              </span>
              {filing.isRevised && (
                <span className="rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[10px] font-semibold text-purple-700">
                  Revised
                </span>
              )}
              {filing.isDuplicate && (
                <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[10px] font-semibold text-orange-800">
                  {filing.isExcludedDuplicate ? 'Duplicate Copy' : 'Duplicate (Retained)'}
                </span>
              )}
            </div>
            <h2 id="filing-detail-title" className="text-base font-bold text-navy-900">
              Original Filing Record Details
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close filing detail panel"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Metadata */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Filing Date (Raw)
              </dt>
              <dd className="mt-1 font-mono font-semibold text-navy-900">
                {filing.filedRaw ?? '—'}
              </dd>
              <p className="mt-0.5 text-[10px] text-slate-500">
                Parsed: {filing.filedDisplay} ({filing.filedFormat})
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Financial Year
              </dt>
              <dd className="mt-1 font-semibold text-navy-900">
                {filing.financialYear ? `FY ${filing.financialYear}` : 'null (non-FY event)'}
              </dd>
              <p className="mt-0.5 text-[10px] text-slate-500">
                Source index: #{filing.originalIndex + 1}
              </p>
            </div>
          </dl>

          {/* Analytical calculation usage */}
          <section
            className={`rounded-xl border p-4 text-xs ${
              filing.usedInFinancialCalculations
                ? 'border-emerald-200 bg-emerald-50/60'
                : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-navy-900">
              <CheckCircle2
                className={`h-4 w-4 ${filing.usedInFinancialCalculations ? 'text-brand-green' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <span>Financial Calculation Status</span>
            </div>
            <p className="mt-1 text-slate-700">{filing.calculationStatusLabel}</p>
          </section>

          {/* Linked Data-Quality Warnings */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Related Data-Quality Warnings ({filing.relatedWarnings.length})
            </h3>
            {filing.relatedWarnings.length === 0 ? (
              <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">
                No warnings or anomalies attached to this filing record.
              </p>
            ) : (
              <div className="space-y-2">
                {filing.relatedWarnings.map((w) => (
                  <article
                    key={w.id}
                    className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-navy-900">
                        <AlertTriangle className="h-3.5 w-3.5 text-brand-orange" aria-hidden="true" />
                        {w.title}
                      </span>
                      <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        {w.severity}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-slate-700">{w.description}</p>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Raw untouched JSON */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                Complete Original JSON Record
              </h3>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-brand-green" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-navy-950 p-4">
              <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
                {jsonText}
              </pre>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
