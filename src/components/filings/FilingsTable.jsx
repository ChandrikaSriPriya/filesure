import { ChevronRight } from 'lucide-react';

const STATUS_BADGE = {
  clean: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  critical: 'border-red-200 bg-red-50 text-red-700',
  high: 'border-orange-200 bg-orange-50 text-orange-800',
  duplicate: 'border-amber-200 bg-amber-50 text-amber-800',
  revised: 'border-purple-200 bg-purple-50 text-purple-700',
  superseded: 'border-slate-200 bg-slate-100 text-slate-600',
  info: 'border-sky-200 bg-sky-50 text-sky-700',
};

export function FilingsTable({ rows = [], onSelectFiling }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[var(--shadow-card)] overflow-hidden">
      {/* Desktop & tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3.5">Filing ID</th>
              <th scope="col" className="px-4 py-3.5">Filing Type</th>
              <th scope="col" className="px-4 py-3.5">Filing Date</th>
              <th scope="col" className="px-4 py-3.5">Financial Year</th>
              <th scope="col" className="px-4 py-3.5">Key Information</th>
              <th scope="col" className="px-4 py-3.5">Quality Status</th>
              <th scope="col" className="px-4 py-3.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.map((row) => (
              <tr
                key={row.key}
                onClick={() => onSelectFiling(row)}
                className="cursor-pointer transition-colors hover:bg-indigo-50/40"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectFiling(row);
                  }
                }}
                aria-label={`Inspect filing ${row.filingId}, ${row.form}`}
              >
                <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-navy-900">
                  {row.filingId}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-700">
                  {row.form}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <div className="font-medium text-slate-800">{row.filedDisplay}</div>
                  {row.filedFormat !== 'YYYY-MM-DD' && (
                    <div className="font-mono text-[10px] text-indigo-600">
                      raw: {row.filedRaw}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                  {row.financialYear ? (
                    <span className="font-medium text-slate-700">
                      FY {row.financialYear}
                    </span>
                  ) : (
                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      null
                    </span>
                  )}
                </td>
                <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                  {row.keySummary}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[row.qualityStatus.tone] ?? STATUS_BADGE.clean}`}
                  >
                    {row.qualityStatus.label}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right text-slate-400">
                  <ChevronRight className="ml-auto h-4 w-4" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list (zero horizontal overflow) */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {rows.map((row) => (
          <li key={row.key}>
            <button
              type="button"
              onClick={() => onSelectFiling(row)}
              className="flex w-full items-start justify-between gap-3 p-4 text-left transition-colors hover:bg-indigo-50/40"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-navy-900">
                    {row.filingId}
                  </span>
                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {row.form}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[row.qualityStatus.tone] ?? STATUS_BADGE.clean}`}
                  >
                    {row.qualityStatus.label}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{row.keySummary}</p>
                <p className="text-[11px] text-slate-400">
                  {row.filedDisplay} • {row.financialYear ? `FY ${row.financialYear}` : 'No FY'}
                </p>
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
