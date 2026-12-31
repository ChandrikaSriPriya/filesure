import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Layers } from 'lucide-react';
import {
  DISPLAY_UNITS,
  formatAxisNumber,
  formatChartValue,
} from '../../utils/chartData.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { ChartCard, LegendPill, MissingDataTooltip } from './ChartCard.jsx';

function ComboTooltip({ active, payload, unitKey }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  if (row.isMissing) return <MissingDataTooltip label={`FY ${row.financialYear}`} />;

  return (
    <div className="max-w-[260px] rounded-xl border border-slate-200 bg-white/95 p-3.5 text-xs shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <span className="font-bold text-navy-900">FY {row.financialYear}</span>
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
          {row.filingId}
        </span>
      </div>

      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            Revenue (left)
          </span>
          <span className="font-semibold tabular-nums text-navy-900">
            {formatIndianWords(row.revenueInr)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span
              className={`h-2 w-2 rounded-full ${row.isLoss ? 'bg-brand-red' : 'bg-brand-teal'}`}
            />
            Profit (right)
          </span>
          <span
            className={`font-semibold tabular-nums ${
              row.isLoss ? 'text-brand-red' : 'text-teal-700'
            }`}
          >
            {formatIndianWords(row.profitInr)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-1.5">
          <span className="text-slate-500">Profit margin</span>
          <span className="font-bold tabular-nums text-purple-700">
            {row.marginPct !== null ? `${row.marginPct.toFixed(2)}%` : '—'}
          </span>
        </div>

        <div className="text-[10px] text-slate-400">
          Displayed in {DISPLAY_UNITS[unitKey]?.label}: {formatChartValue(row.revenueInr, unitKey)} / {formatChartValue(row.profitInr, unitKey)}
        </div>
      </div>
    </div>
  );
}

export function RevenueProfitComboChart({ data, unitKey, onSelectFy }) {
  const missingPoint = data.find((d) => d.isMissing);

  return (
    <ChartCard
      icon={Layers}
      accent="teal"
      title="Revenue vs Profit (Dual Scale)"
      subtitle={`Revenue bars (left axis) compared with net profit/loss line (right axis) in ${DISPLAY_UNITS[unitKey]?.label}`}
      badge={
        <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10px] font-semibold text-teal-700">
          Separate Y-axes
        </span>
      }
      legend={
        <>
          <LegendPill color="#4f46e5" label="Revenue (left Y-axis)" />
          <LegendPill color="#0d9488" label="Profit / Loss (right Y-axis)" variant="line" />
          <LegendPill color="#dc2626" label="Loss-making dot" />
          <LegendPill color="#f59e0b" label="Missing FY (2020-21)" variant="box" />
        </>
      }
      footer="Separate Y-axes prevent smaller profit figures from being flattened by revenue scale. Always read bars against the left axis and the profit line against the right axis."
    >
      <div className="h-[320px] w-full sm:h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 20, right: 8, left: 4, bottom: 8 }}
            onClick={(state) => {
              if (state?.activeLabel) onSelectFy?.(state.activeLabel);
            }}
          >
            <defs>
              <linearGradient id="revComboGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.92} />
                <stop offset="100%" stopColor="#1e3a8a" stopOpacity={0.78} />
              </linearGradient>
            </defs>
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
              yAxisId="revenue"
              orientation="left"
              tickFormatter={(val) => formatAxisNumber(val, unitKey)}
              tick={{ fill: '#4338ca', fontSize: 11, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <YAxis
              yAxisId="profit"
              orientation="right"
              tickFormatter={(val) => formatAxisNumber(val, unitKey)}
              tick={{ fill: '#0f766e', fontSize: 11, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              content={<ComboTooltip unitKey={unitKey} />}
              cursor={{ fill: 'rgb(79 70 229 / 0.04)' }}
            />
            <ReferenceLine yAxisId="profit" y={0} stroke="#94a3b8" strokeDasharray="3 3" />
            {missingPoint && (
              <ReferenceLine
                yAxisId="revenue"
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
              yAxisId="revenue"
              dataKey="revenueDisplay"
              name="Revenue"
              fill="url(#revComboGrad)"
              radius={[6, 6, 0, 0]}
              maxBarSize={38}
              isAnimationActive={false}
            />
            <Line
              yAxisId="profit"
              type="monotone"
              dataKey="profitDisplay"
              name="Profit / Loss"
              stroke="#0d9488"
              strokeWidth={3}
              connectNulls={false}
              dot={(props) => {
                const { cx, cy, payload } = props;
                if (typeof cx !== 'number' || typeof cy !== 'number' || payload?.isMissing) {
                  return null;
                }
                return (
                  <circle
                    key={`combo-dot-${payload.financialYear}`}
                    cx={cx}
                    cy={cy}
                    r={payload.isLoss ? 5.5 : 4.5}
                    fill={payload.isLoss ? '#dc2626' : '#0d9488'}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                );
              }}
              activeDot={{ r: 7, stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
