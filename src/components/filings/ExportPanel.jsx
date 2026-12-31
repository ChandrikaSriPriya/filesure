import { Download, FileCode2, FileSpreadsheet } from 'lucide-react';

export function ExportPanel({
  originalCount,
  processedYearsCount,
  onDownloadOriginal,
  onDownloadProcessed,
}) {
  return (
    <section
      aria-labelledby="export-heading"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      <h2 id="export-heading" className="sr-only">
        Download and export company datasets
      </h2>

      {/* Button 1: Original Filings JSON */}
      <article className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-navy-900">
            <FileCode2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-navy-900">
                Original Filings Dataset
              </h3>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                Untouched source
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Complete raw JSON preserving company name, source note, all{' '}
              <strong className="tabular-nums">{originalCount}</strong> original filing records (including duplicates), raw values, and original date formats.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDownloadOriginal}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 whitespace-nowrap"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download Original JSON</span>
        </button>
      </article>

      {/* Button 2: Processed Financial Data JSON */}
      <article className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/60 via-white to-teal-50/50 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-100 text-emerald-700">
            <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-navy-900">
                Processed Financial Data
              </h3>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Analyzed export
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Exports normalized INR figures ({processedYearsCount} primary FYs), growth &amp; margin calculations, revised deltas, data-quality warnings, and processing methodology notes.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDownloadProcessed}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 whitespace-nowrap"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download Processed JSON</span>
        </button>
      </article>
    </section>
  );
}
