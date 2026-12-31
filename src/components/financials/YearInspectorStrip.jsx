import { AlertTriangle, FileEdit, Info, X } from 'lucide-react';
import { formatIndianWords, formatLakhs } from '../../utils/overviewFormatters.js';

export function YearInspectorStrip({ selectedRecord, onClear }) {
  if (!selectedRecord) return null;

  if (selectedRecord.isMissing) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 shadow-sm sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                FY {selectedRecord.financialYear} — Missing Accounts Filing
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/85">
                No Accounts filing is present for FY {selectedRecord.financialYear}. It is preserved as an explicit gap (null) and is never treated as zero revenue or a reported loss.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg p-1 text-amber-800 hover:bg-amber-100"
            aria-label="Clear selected year"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-teal-50/60 p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Info className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-navy-900">
              Inspecting FY {selectedRecord.financialYear}
            </h3>
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
              {selectedRecord.filingId}
            </span>
            {selectedRecord.isRevised && (
              <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                <FileEdit className="h-3 w-3" aria-hidden="true" />
                Revised (replaces {selectedRecord.supersededFilingIds?.join(', ')})
              </span>
            )}
            {selectedRecord.hasCriticalAnomaly && (
              <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                Verify reporting unit
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs">
            <span className="text-slate-600">
              Revenue:{' '}
              <strong className="tabular-nums text-navy-900">
                {formatIndianWords(selectedRecord.revenueInr)}
              </strong>{' '}
              <span className="font-mono text-[11px] text-slate-500">
                (raw: {selectedRecord.originalRevenue} {selectedRecord.originalUnit})
              </span>
            </span>
            <span className="text-slate-600">
              Profit / Loss:{' '}
              <strong
                className={`tabular-nums ${selectedRecord.isLoss ? 'text-brand-red' : 'text-emerald-700'}`}
              >
                {formatLakhs(selectedRecord.profitInr)}
              </strong>{' '}
              <span className="font-mono text-[11px] text-slate-500">
                (raw: {selectedRecord.originalProfit} {selectedRecord.originalUnit})
              </span>
            </span>
            <span className="text-slate-600">
              Margin:{' '}
              <strong className="tabular-nums text-purple-700">
                {selectedRecord.marginPct !== null
                  ? `${selectedRecord.marginPct.toFixed(2)}%`
                  : '—'}
              </strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClear}
          className="self-start rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-navy-900"
        >
          Clear
        </button>
      </div>
    </section>
  );
}
