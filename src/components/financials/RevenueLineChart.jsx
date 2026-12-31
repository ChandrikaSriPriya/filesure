import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import {
  DISPLAY_UNITS,
  formatAxisNumber,
  formatChartValue,
} from '../../utils/chartData.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { ChartCard, LegendPill, MissingDataTooltip } from './ChartCard.jsx';

function RevenueDot({ cx, cy, payload, selectedFy }) {
  if (typeof cx !== 'number' || typeof cy !== 'number' || payload?.isMissing) {
    return null;
  }

  const isSelected = selectedFy === payload.financialYear;
  let fill = '#4f46e5';
  let stroke = '#ffffff';
  let r = isSelected ? 7 : 5;

  if (payload.isHighestRevenue) {
    fill = '#059669';
    r = isSelected ? 8.5 : 7;
  } else if (payload.hasCriticalAnomaly) {
    fill = '#ea580c';
    r = isSelected ? 8 : 6.5;
  } else if (payload.isRevised) {
    fill = '#7c3aed';
    r = isSelected ? 8 : 6;
  }

  return (
    <g>
      {(payload.isHighestRevenue || isSelected) && (
        <circle
          cx={cx}
          cy={cy}
          r={r + 4}
          fill={fill}
          fillOpacity={0.18}
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      {payload.isHighestRevenue && (
        <text
          x={cx}
          y={cy - 14}
          textAnchor="end"
          fill="#065f46"
          fontSize={10}
          fontWeight={700}
        >
          Peak
        </text>
      )}
    </g>
  );
}

function RevenueTooltip({ active, payload, unitKey }) {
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
          <span className="text-slate-500">Revenue</span>
          <span className="font-display text-sm font-bold tabular-nums text-navy-900">
            {formatIndianWords(row.revenueInr)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">In {DISPLAY_UNITS[unitKey]?.label}</span>
          <span className="font-medium tabular-nums text-indigo-700">
            {formatChartValue(row.revenueInr, unitKey)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">Original filing</span>
          <span className="font-mono text-[11px] text-slate-600">
            {row.originalRevenue} {row.originalUnit}
          </span>
        </div>
      </div>

      {(row.isHighestRevenue || row.isRevised || row.hasCriticalAnomaly) && (
        <div className="mt-2.5 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
          {row.isHighestRevenue && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              Highest revenue year
            </span>
          )}
          {row.isRevised && (
            <span className="rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
              Revised statement
            </span>
          )}
          {row.hasCriticalAnomaly && (
            <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
              Verify unit label
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function RevenueLineChart({ data, unitKey, selectedFy, onSelectFy }) {
  const missingPoint = data.find((d) => d.isMissing);

  return (
    <ChartCard
      icon={TrendingUp}
      accent="indigo"
      title="Revenue Growth Analysis"
      subtitle={`Annual reported revenue from FY 2016-17 to FY 2024-25 in ${DISPLAY_UNITS[unitKey]?.label}`}
      badge={
        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
          Line breaks on missing FY
        </span>
      }
      legend={
        <>
          <LegendPill color="#4f46e5" label="Revenue" variant="line" />
          <LegendPill color="#059669" label="Highest year (FY 2024-25)" />
          <LegendPill color="#7c3aed" label="Revised filing (FY 2021-22)" />
          <LegendPill color="#ea580c" label="Flagged variance (FY 2023-24)" />
          <LegendPill color="#f59e0b" label="Missing FY (2020-21)" variant="box" />
        </>
      }
      footer="Duplicate filing S1081 is excluded from totals so FY 2018-19 is counted once. Revised filing S1171 is used for FY 2021-22. The line intentionally breaks at FY 2020-21 because no Accounts filing exists."
    >
      <div className="h-[320px] w-full sm:h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 24, right: 20, left: 4, bottom: 8 }}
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
              width={62}
            />
            <Tooltip
              content={<RevenueTooltip unitKey={unitKey} />}
              cursor={{ stroke: '#6366f1', strokeWidth: 1, strokeDasharray: '4 4' }}
            />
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
            <Line
              type="monotone"
              dataKey="revenueDisplay"
              name="Revenue"
              stroke="#4f46e5"
              strokeWidth={3}
              connectNulls={false}
              dot={(props) => (
                <RevenueDot
                  key={`rev-dot-${props.payload?.financialYear}`}
                  {...props}
                  selectedFy={selectedFy}
                />
              )}
              activeDot={{ r: 8, stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
