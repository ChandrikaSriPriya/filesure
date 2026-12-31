import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity } from 'lucide-react';
import { YOY_CAP_LIMIT } from '../../utils/chartData.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { ChartCard, LegendPill, MissingDataTooltip } from './ChartCard.jsx';

function YoYTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  if (row.isMissing) return <MissingDataTooltip label={`FY ${row.financialYear}`} />;

  const pctLabel =
    typeof row.actualGrowthPct === 'number'
      ? `${row.actualGrowthPct > 0 ? '+' : ''}${row.actualGrowthPct.toFixed(2)}%`
      : '—';

  return (
    <div className="max-w-[290px] rounded-xl border border-slate-200 bg-white/95 p-3.5 text-xs shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <span className="font-bold text-navy-900">
          FY {row.previousFinancialYear} → FY {row.financialYear}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            row.isConsecutive
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {row.isConsecutive ? 'Consecutive YoY' : `${row.yearGap}-yr span`}
        </span>
      </div>

      <div className="mt-2 space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">Exact revenue change</span>
          <span
            className={`font-display text-sm font-bold tabular-nums ${
              row.actualGrowthPct < 0
                ? 'text-brand-red'
                : row.isConsecutive
                  ? 'text-emerald-700'
                  : 'text-amber-700'
            }`}
          >
            {pctLabel}
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 px-2.5 py-2 font-mono text-[10px] leading-relaxed text-slate-600 border border-slate-100">
          ({formatIndianWords(row.currentRevenueInr, { short: true })} −{' '}
          {formatIndianWords(row.previousRevenueInr, { short: true })}) ÷{' '}
          {formatIndianWords(row.previousRevenueInr, { short: true })} × 100
        </div>

        {row.isCapped && (
          <p className="text-[11px] font-medium text-orange-700">
            Bar visually capped at ±{YOY_CAP_LIMIT}% so other years remain readable.
          </p>
        )}

        {!row.isConsecutive && row.skippedFinancialYears?.length > 0 && (
          <p className="text-[11px] font-medium text-amber-800">
            Non-consecutive comparison: FY {row.skippedFinancialYears.join(', ')} filing is missing.
          </p>
        )}
      </div>
    </div>
  );
}

export function YoYGrowthBarChart({
  data,
  capOutliers,
  onToggleCap,
  onSelectFy,
}) {
  const missingPoint = data.find((d) => d.isMissing);
  const hasCappedPoint = data.some((d) => d.isCapped);

  return (
    <ChartCard
      icon={Activity}
      accent="orange"
      title="Year-over-Year Revenue Growth (%)"
      subtitle="Distinguishes consecutive YoY growth from multi-year gap comparisons"
      badge={
        hasCappedPoint ? (
          <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[10px] font-semibold text-orange-800">
            Scale capped at ±{YOY_CAP_LIMIT}%
          </span>
        ) : (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
            Full linear scale
          </span>
        )
      }
      controls={
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onToggleCap(true)}
            className={`rounded-lg px-2.5 py-1 transition-colors ${
              capOutliers
                ? 'bg-white text-navy-900 shadow-xs'
                : 'text-slate-500 hover:text-navy-900'
            }`}
          >
            Focus (±{YOY_CAP_LIMIT}%)
          </button>
          <button
            type="button"
            onClick={() => onToggleCap(false)}
            className={`rounded-lg px-2.5 py-1 transition-colors ${
              !capOutliers
                ? 'bg-white text-navy-900 shadow-xs'
                : 'text-slate-500 hover:text-navy-900'
            }`}
          >
            Linear
          </button>
        </div>
      }
      legend={
        <>
          <LegendPill color="#059669" label="Positive consecutive YoY" />
          <LegendPill color="#dc2626" label="Negative consecutive YoY" />
          <LegendPill color="#d97706" label="Non-consecutive 2-yr span (FY 2021-22)" variant="box" />
          <LegendPill color="#f59e0b" label="Missing FY (2020-21)" variant="box" />
        </>
      }
      footer={
        hasCappedPoint
          ? `Exact FY 2024-25 revenue change is +${data.find((d) => d.isCapped)?.actualGrowthPct.toFixed(1)}% (shown capped at +${YOY_CAP_LIMIT}% in Focus mode for readability). Switch to Linear to view the unscaled outlier bar.`
          : 'Non-consecutive comparisons (FY 2021-22 vs FY 2019-20) are highlighted in amber because FY 2020-21 has no Accounts filing.'
      }
    >
      <div className="h-[320px] w-full sm:h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 28, right: 16, left: 6, bottom: 12 }}
            onClick={(state) => {
              if (state?.activeLabel) onSelectFy?.(state.activeLabel);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="financialYear"
              tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
              interval={0}
              angle={-25}
              textAnchor="end"
              height={46}
            />
            <YAxis
              tickFormatter={(val) => `${val}%`}
              tick={{ fill: '#475569', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={62}
            />
            <Tooltip
              content={<YoYTooltip />}
              cursor={{ fill: 'rgb(15 29 61 / 0.04)' }}
            />
            <ReferenceLine y={0} stroke="#64748b" strokeWidth={1.5} />
            {missingPoint && (
              <ReferenceLine
                x={missingPoint.financialYear}
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                label={{
                  value: 'No Filing',
                  position: 'insideTop',
                  fill: '#b45309',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
            )}
            <Bar
              dataKey="plotValue"
              name="Revenue Growth %"
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
              isAnimationActive={false}
            >
              {data.map((entry) => {
                if (entry.isMissing) {
                  return <Cell key={`yoy-${entry.financialYear}`} fill="transparent" />;
                }
                if (!entry.isConsecutive) {
                  return (
                    <Cell
                      key={`yoy-${entry.financialYear}`}
                      fill="#f59e0b"
                      fillOpacity={0.35}
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                    />
                  );
                }
                return (
                  <Cell
                    key={`yoy-${entry.financialYear}`}
                    fill={entry.actualGrowthPct < 0 ? '#dc2626' : '#059669'}
                  />
                );
              })}
              <LabelList
                dataKey="actualGrowthPct"
                position="top"
                formatter={(val) => {
                  if (typeof val !== 'number') return '';
                  const sign = val > 0 ? '+' : '';
                  return Math.abs(val) >= 1000
                    ? `${sign}${Math.round(val).toLocaleString('en-IN')}%`
                    : `${sign}${val.toFixed(0)}%`;
                }}
                style={{ fontSize: 10, fontWeight: 700, fill: '#334155' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
