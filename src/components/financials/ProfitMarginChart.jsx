import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Percent } from 'lucide-react';
import { formatIndianWords } from '../../utils/overviewFormatters.js';
import { ChartCard, LegendPill, MissingDataTooltip } from './ChartCard.jsx';

function MarginDot({ cx, cy, payload }) {
  if (typeof cx !== 'number' || typeof cy !== 'number' || payload?.isMissing) {
    return null;
  }

  let fill = '#7c3aed';
  let r = 5;
  let tag = null;

  if (payload.isHighestMargin) {
    fill = '#059669';
    r = 7;
    tag = { text: `${payload.marginPct.toFixed(1)}%`, dy: -13, color: '#065f46' };
  } else if (payload.isLowestMargin) {
    fill = '#dc2626';
    r = 7;
    tag = { text: `${payload.marginPct.toFixed(1)}%`, dy: 18, color: '#991b1b' };
  } else if (payload.marginPct < 0) {
    fill = '#dc2626';
    r = 5.5;
  }

  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke="#ffffff" strokeWidth={2} />
      {tag && (
        <text
          x={cx}
          y={cy + tag.dy}
          textAnchor="middle"
          fill={tag.color}
          fontSize={10}
          fontWeight={700}
        >
          {tag.text}
        </text>
      )}
    </g>
  );
}

function MarginTooltip({ active, payload }) {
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
          <span className="text-slate-500">Profit margin</span>
          <span
            className={`font-display text-sm font-bold tabular-nums ${
              row.marginPct < 0 ? 'text-brand-red' : 'text-purple-700'
            }`}
          >
            {row.marginPct !== null ? `${row.marginPct.toFixed(2)}%` : '—'}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-slate-500">Profit / Revenue</span>
          <span className="tabular-nums text-[11px] text-slate-600">
            {formatIndianWords(row.profitInr, { short: true })} / {formatIndianWords(row.revenueInr, { short: true })}
          </span>
        </div>
      </div>

      {(row.isHighestMargin || row.isLowestMargin) && (
        <div className="mt-2 border-t border-slate-100 pt-2">
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              row.isHighestMargin
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {row.isHighestMargin ? 'Highest reported margin' : 'Lowest reported margin'}
          </span>
        </div>
      )}
    </div>
  );
}

export function ProfitMarginChart({ data, averageMarginPct, onSelectFy }) {
  const missingPoint = data.find((d) => d.isMissing);

  return (
    <ChartCard
      icon={Percent}
      accent="purple"
      title="Profit Margin Analysis"
      subtitle="Annual net margin = (Profit / Revenue) × 100 across reported years"
      legend={
        <>
          <LegendPill color="#7c3aed" label="Profit margin (%)" variant="line" />
          <LegendPill color="#059669" label="Highest margin (FY 2024-25)" />
          <LegendPill color="#dc2626" label="Negative / lowest margin" />
          <LegendPill color="#f59e0b" label="Missing FY (2020-21)" variant="box" />
        </>
      }
      footer={
        averageMarginPct !== null
          ? `Simple average margin across reported years: ${averageMarginPct.toFixed(2)}%. Notice FY 2023-24 retains an 8.64% margin despite its sharp scale drop—another signal to verify its reported unit.`
          : 'Margin computed directly from normalized INR revenue and profit figures.'
      }
    >
      <div className="h-[310px] w-full sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 24, right: 18, left: 2, bottom: 8 }}
            onClick={(state) => {
              if (state?.activeLabel) onSelectFy?.(state.activeLabel);
            }}
          >
            <defs>
              <linearGradient id="marginAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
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
              tickFormatter={(val) => `${val}%`}
              tick={{ fill: '#475569', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={52}
              domain={[-22, 16]}
            />
            <Tooltip content={<MarginTooltip />} />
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
            <Area
              type="monotone"
              dataKey="marginPct"
              name="Profit Margin"
              stroke="#7c3aed"
              strokeWidth={3}
              fill="url(#marginAreaGrad)"
              connectNulls={false}
              dot={(props) => (
                <MarginDot
                  key={`margin-dot-${props.payload?.financialYear}`}
                  {...props}
                />
              )}
              activeDot={{ r: 8, stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
