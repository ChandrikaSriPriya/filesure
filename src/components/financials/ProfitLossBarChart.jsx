import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import {
  DISPLAY_UNITS,
  formatAxisNumber,
  formatChartValue,
} from '../../utils/chartData.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { ChartCard, LegendPill, MissingDataTooltip } from './ChartCard.jsx';

function ProfitLossTooltip({ active, payload, unitKey }) {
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

      <div className="mt-2 space-y-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">
            {row.isLoss ? 'Reported loss' : 'Reported profit'}
          </span>
          <span
            className={`font-display text-sm font-bold tabular-nums ${
              row.isLoss ? 'text-brand-red' : 'text-emerald-700'
            }`}
          >
            {formatIndianWords(row.profitInr)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">In {DISPLAY_UNITS[unitKey]?.label}</span>
          <span className="font-medium tabular-nums text-slate-700">
            {formatChartValue(row.profitInr, unitKey)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">Original filing</span>
          <span className="font-mono text-[11px] text-slate-600">
            {row.originalProfit} {row.originalUnit}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            row.isLoss
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {row.isLoss ? 'Loss-making year' : 'Profitable year'}
        </span>
        {row.isHighestProfit && (
          <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
            Peak profit
          </span>
        )}
        {row.isRevised && (
          <span className="rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
            Revised
          </span>
        )}
      </div>
    </div>
  );
}

export function ProfitLossBarChart({ data, unitKey, selectedFy, onSelectFy }) {
  const missingPoint = data.find((d) => d.isMissing);

  return (
    <ChartCard
      icon={BarChart3}
      accent="emerald"
      title="Profit & Loss Analysis"
      subtitle={`Net reported profit or loss per financial year (${DISPLAY_UNITS[unitKey]?.label})`}
      legend={
        <>
          <LegendPill color="#059669" label="Profitable year" />
          <LegendPill color="#0f766e" label="Peak profit (FY 2024-25)" />
          <LegendPill color="#dc2626" label="Reported loss (below zero)" />
          <LegendPill color="#f59e0b" label="Missing FY (2020-21)" variant="box" />
        </>
      }
      footer="Negative bars represent actual reported losses (FY 2016-17 and FY 2019-20). Missing FY 2020-21 is intentionally blank rather than plotted as zero."
    >
      <div className="h-[310px] w-full sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 18, right: 16, left: 4, bottom: 8 }}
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
              tickFormatter={(val) => formatAxisNumber(val, unitKey)}
              tick={{ fill: '#475569', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip
              content={<ProfitLossTooltip unitKey={unitKey} />}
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
            <Bar dataKey="profitDisplay" name="Profit / Loss" radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false}>
              {data.map((entry) => {
                if (entry.isMissing) {
                  return <Cell key={`pl-${entry.financialYear}`} fill="transparent" />;
                }
                const fill = entry.isLoss
                  ? '#dc2626'
                  : entry.isHighestProfit
                    ? '#0f766e'
                    : '#059669';
                const opacity =
                  selectedFy && selectedFy !== entry.financialYear ? 0.55 : 1;
                return (
                  <Cell
                    key={`pl-${entry.financialYear}`}
                    fill={fill}
                    fillOpacity={opacity}
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
