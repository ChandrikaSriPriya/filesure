import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Info, Users } from 'lucide-react';
import { OriginalFilingToggle } from './OriginalFilingToggle.jsx';

function ShareholderTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1.5">
        <span className="font-bold text-navy-900">FY {row.financialYear}</span>
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
          {row.filingId}
        </span>
      </div>
      <div className="mt-1.5 flex items-baseline justify-between gap-4">
        <span className="text-slate-500">Shareholders</span>
        <span className="font-display text-sm font-bold tabular-nums text-sky-700">
          {row.shareholders}
        </span>
      </div>
      <p className="mt-1 text-[10px] text-slate-400">Filed: {row.filedDisplay}</p>
    </div>
  );
}

export function ShareholderSection({ records = [], comparison }) {
  return (
    <section
      aria-labelledby="shareholders-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50 text-sky-700">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="shareholders-heading" className="text-base font-bold text-navy-900">
              Shareholder Information
            </h2>
            <p className="text-xs text-slate-500">
              Counts reported in supplied annual return filings
            </p>
          </div>
        </div>

        {comparison && (
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <span>FY {comparison.earliestFy}: {comparison.earliestCount}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>FY {comparison.latestFy}: {comparison.latestCount}</span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums">
              {comparison.diff >= 0 ? '+' : ''}{comparison.diff} ({comparison.pctChange?.toFixed(0)}%)
            </span>
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Count cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1">
          {records.map((rec, idx) => {
            const isLatest = idx === records.length - 1;
            return (
              <article
                key={rec.filingId}
                className={`rounded-xl border p-4 ${
                  isLatest
                    ? 'border-sky-200 bg-sky-50/55'
                    : 'border-slate-200/80 bg-slate-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-navy-900">
                        FY {rec.financialYear}
                      </span>
                      <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {rec.filingId}
                      </span>
                      {isLatest && (
                        <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Latest on record
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Annual return filed {rec.filedDisplay}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-extrabold tabular-nums text-sky-800">
                      {rec.shareholders}
                    </div>
                    <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Shareholders
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <OriginalFilingToggle
                    label="Inspect Original Annual Return"
                    payload={rec.raw}
                  />
                </div>
              </article>
            );
          })}
        </div>

        {/* Growth bar chart */}
        <div className="flex flex-col rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 lg:col-span-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Reported Shareholder Count Growth
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Only FYs with supplied Annual return filings are plotted
          </p>

          <div className="mt-3 h-[230px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={records} margin={{ top: 24, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="financialYear"
                  tickFormatter={(v) => `FY ${v}`}
                  tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 6]}
                />
                <Tooltip
                  content={<ShareholderTooltip />}
                  cursor={{ fill: 'rgb(14 165 233 / 0.08)' }}
                />
                <Bar
                  dataKey="shareholders"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={56}
                  isAnimationActive={false}
                >
                  {records.map((entry, idx) => (
                    <Cell
                      key={entry.filingId}
                      fill={idx === records.length - 1 ? '#0284c7' : '#6366f1'}
                    />
                  ))}
                  <LabelList
                    dataKey="shareholders"
                    position="top"
                    style={{ fontSize: 12, fontWeight: 700, fill: '#0f1d3d' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <span>
          No shareholder names or ownership percentages appear in the supplied records. Shareholder counts are available <strong>only</strong> for financial years with annual return filings ({records.map((r) => `FY ${r.financialYear}`).join(', ')}).
        </span>
      </div>
    </section>
  );
}
