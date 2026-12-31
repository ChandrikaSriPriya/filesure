import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  FileWarning,
  Hash,
  Layers,
  Users,
} from 'lucide-react';
import { formatDisplayDate } from '../utils/dateUtils.js';
import { formatINR } from '../utils/financialMetrics.js';

function MetricCard({ icon: Icon, label, value, hint, tone }) {
  const toneClasses = {
    indigo: {
      iconBg: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
      value: 'text-navy-900',
    },
    teal: {
      iconBg: 'bg-teal-50 text-teal-700 border-teal-200/80',
      value: 'text-teal-800',
    },
    purple: {
      iconBg: 'bg-purple-50 text-purple-700 border-purple-200/80',
      value: 'text-purple-800',
    },
    emerald: {
      iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      value: 'text-emerald-800',
    },
    orange: {
      iconBg: 'bg-orange-50 text-orange-700 border-orange-200/80',
      value: 'text-orange-800',
    },
    red: {
      iconBg: 'bg-red-50 text-brand-red border-red-200/80',
      value: 'text-red-800',
    },
  };

  const styles = toneClasses[tone] ?? toneClasses.indigo;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${styles.iconBg}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div className={`mt-3 font-display text-3xl font-bold tabular-nums ${styles.value}`}>
        {value}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/**
 * Temporary diagnostic component verifying that the complete original JSON
 * dataset is loaded, preserved (including duplicates & null FYs), and ready
 * for future dashboard modules.
 */
export function DatasetInspector({
  companyData,
  inspection,
  rawDataset,
  rawJsonText,
  onDownloadOriginal,
}) {
  const [showRawJson, setShowRawJson] = useState(false);

  if (!companyData || !inspection) return null;

  const { companyInfo } = companyData;
  const displayJson = rawJsonText ?? JSON.stringify(rawDataset, null, 2);

  return (
    <div className="space-y-6">
      {/* Temporary inspector banner */}
      <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/70 p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <Database className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-navy-900">
                  Temporary Dataset Inspector
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Original JSON preserved
                </span>
              </div>
              <p className="text-sm text-slate-600">
                All records loaded dynamically via Fetch API without deduplication, unit normalization, or growth/margin calculations.
              </p>
              {companyInfo.sourceNote && (
                <p className="text-xs text-slate-500">
                  Source note: <span className="italic">&ldquo;{companyInfo.sourceNote}&rdquo;</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowRawJson((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showRawJson ? 'Hide Raw JSON' : 'Inspect Raw JSON'}</span>
              {showRawJson ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onDownloadOriginal}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Original JSON</span>
            </button>
          </div>
        </div>

        {showRawJson && (
          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-navy-950 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-[11px] font-medium text-slate-400">
              <span>public/company-data.json (verbatim)</span>
              <span>{displayJson.length.toLocaleString('en-IN')} bytes</span>
            </div>
            <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
              {displayJson}
            </pre>
          </div>
        )}
      </section>

      {/* Core required inspection KPIs */}
      <section aria-label="Dataset inspection metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard
            icon={Layers}
            label="Total Original Filings"
            value={inspection.totalFilings}
            hint={`${inspection.uniqueFilingIdsCount} unique filing IDs preserved`}
            tone="indigo"
          />
          <MetricCard
            icon={FileSpreadsheet}
            label="Financial Filings"
            value={inspection.financialFilingsCount}
            hint={`Units kept raw: ${inspection.originalUnits.map((u) => u.unit).join(', ') || '—'}`}
            tone="teal"
          />
          <MetricCard
            icon={CalendarRange}
            label="Corporate Event Filings"
            value={inspection.corporateEventFilingsCount}
            hint="Incorporation, annual returns, directors, shares & loans"
            tone="purple"
          />
          <MetricCard
            icon={Calendar}
            label="Available Financial Years"
            value={inspection.availableFinancialYears.length}
            hint={`${inspection.nullFinancialYearCount} record${inspection.nullFinancialYearCount === 1 ? '' : 's'} with null financial year`}
            tone="emerald"
          />
          <MetricCard
            icon={Copy}
            label="Duplicate Filing IDs"
            value={inspection.duplicateIds.length}
            hint={
              inspection.duplicateIds.length > 0
                ? inspection.duplicateIds.map((d) => `${d.id} (×${d.count})`).join(', ')
                : 'No duplicate IDs detected'
            }
            tone="orange"
          />
          <MetricCard
            icon={FileWarning}
            label="Records w/ Missing Fields"
            value={inspection.recordsWithMissingFieldsCount}
            hint="Includes null, empty, or omitted expected fields"
            tone="red"
          />
        </div>
      </section>

      {/* Extracted Company Information snapshot */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Building2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-navy-900">
            Extracted Company Information (from Incorporation Filing)
          </h3>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/75 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Company Name
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-navy-900">
              {companyInfo.name ?? '—'}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/75 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Incorporation Date
            </dt>
            <dd className="mt-1.5 text-sm font-semibold text-navy-900">
              {formatDisplayDate(companyInfo.incorporationDateRaw)}
            </dd>
            {companyInfo.incorporationDateRaw && (
              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                raw: {companyInfo.incorporationDateRaw}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/75 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Initial Capital (INR)
            </dt>
            <dd className="mt-1.5 text-sm font-semibold tabular-nums text-navy-900">
              {formatINR(companyInfo.initialCapitalInr)}
            </dd>
            {companyInfo.incorporationFilingId && (
              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                filing: {companyInfo.incorporationFilingId}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/75 p-4">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Initial Directors
            </dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {companyInfo.initialDirectors.length > 0 ? (
                companyInfo.initialDirectors.map((director) => (
                  <span
                    key={director}
                    className="inline-flex items-center rounded-lg border border-indigo-200/70 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800"
                  >
                    {director}
                  </span>
                ))
              ) : (
                <span className="text-sm text-slate-500">—</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* Financial years & format diagnostics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h3 className="text-sm font-semibold text-navy-900">
              Available Financial Years
            </h3>
            <span className="text-xs font-medium text-slate-500">
              Sorted without modifying source
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {inspection.availableFinancialYears.map((fy) => (
              <span
                key={fy}
                className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold tabular-nums text-emerald-800"
              >
                FY {fy}
              </span>
            ))}
            {inspection.nullFinancialYearCount > 0 && (
              <span className="inline-flex items-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                null ({inspection.nullFinancialYearCount} events)
              </span>
            )}
          </div>

          {inspection.revisedFilingsCount > 0 && (
            <p className="mt-4 rounded-xl border border-purple-200/80 bg-purple-50/70 px-3.5 py-2.5 text-xs text-purple-900">
              Revised financial filings preserved:{' '}
              <strong className="font-mono">
                {inspection.revisedFilingIds.join(', ')}
              </strong>
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h3 className="text-sm font-semibold text-navy-900">
              Detected Filing Types &amp; Date Formats
            </h3>
            <span className="text-xs font-medium text-slate-500">
              {inspection.invalidDatesCount === 0
                ? 'All dates valid'
                : `${inspection.invalidDatesCount} invalid date(s)`}
            </span>
          </div>

          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {inspection.formBreakdown.map(({ form, count }) => (
                <span
                  key={form}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  <span>{form}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-navy-900 border border-slate-200/80">
                    {count}
                  </span>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Date formats:
              </span>
              {inspection.dateFormatBreakdown.map(({ format, count }) => (
                <span
                  key={format}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-indigo-800"
                >
                  <span>{format}</span>
                  <span className="text-indigo-500">×{count}</span>
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Complete list of Filing IDs (original sequence preserved) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-[var(--shadow-card)] overflow-hidden">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-navy-900">
              List of Filing IDs ({inspection.filingIds.length} records, original order)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Duplicates and revised filings remain intact
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
            <thead className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3 sm:px-6">#</th>
                <th scope="col" className="px-4 py-3">Filing ID</th>
                <th scope="col" className="px-4 py-3">Form Type</th>
                <th scope="col" className="px-4 py-3">Filed (Raw)</th>
                <th scope="col" className="px-4 py-3">Format</th>
                <th scope="col" className="px-4 py-3">Financial Year</th>
                <th scope="col" className="px-4 py-3 sm:px-6">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {inspection.filingIds.map((item) => (
                <tr
                  key={`${item.id}-${item.originalIndex}`}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-400 sm:px-6">
                    {item.originalIndex + 1}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-navy-900">
                    {item.id}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                    {item.form}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                    {item.filedRaw ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        item.dateFormat === 'YYYY-MM-DD'
                          ? 'border-slate-200 bg-slate-50 text-slate-600'
                          : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {item.dateFormat}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">
                    {item.financialYear ? (
                      <span className="text-slate-700">{item.financialYear}</span>
                    ) : (
                      <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                        null
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 sm:px-6">
                    <div className="flex flex-wrap gap-1.5">
                      {item.isDuplicate && (
                        <span className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                          Duplicate ID
                        </span>
                      )}
                      {item.isRevised && (
                        <span className="inline-flex rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                          Revised
                        </span>
                      )}
                      {item.missingFields.length > 0 && (
                        <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          Missing: {item.missingFields.join(', ')}
                        </span>
                      )}
                      {!item.isDuplicate &&
                        !item.isRevised &&
                        item.missingFields.length === 0 && (
                          <span className="text-slate-300">—</span>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Missing fields detail breakdown */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <AlertTriangle className="h-4 w-4 text-brand-orange" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-navy-900">
            Records Containing Missing Fields ({inspection.recordsWithMissingFieldsCount})
          </h3>
        </div>

        {inspection.recordsWithMissingFields.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">
            Every record contains all expected non-null fields.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {inspection.recordsWithMissingFields.map((rec) => (
              <div
                key={`missing-${rec.id}-${rec.originalIndex}`}
                className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-navy-900">
                    {rec.id}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {rec.form}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  filed: {rec.filedRaw ?? '—'}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {rec.missingFields.map((field) => (
                    <span
                      key={field}
                      className="inline-flex rounded-md border border-red-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-red"
                    >
                      {field}: null
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
