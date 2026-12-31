import {
  Award,
  BarChart2,
  CheckCircle2,
  IndianRupee,
  Percent,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { KpiCard } from '../overview/KpiCard.jsx';
import { formatChartValue } from '../../utils/chartData.js';
import { formatIndianWords } from '../../utils/overviewFormatters.js';

export function FinancialSummaryGrid({ financialAnalysis, unitKey }) {
  if (!financialAnalysis) return null;

  const { revenueMetrics, profitLossMetrics, profitMargins, annualRecords } =
    financialAnalysis;
  const latest = annualRecords[annualRecords.length - 1] ?? null;
  const overallRev = revenueMetrics.overallChange;

  return (
    <section aria-labelledby="fin-summary-heading" className="space-y-4">
      <div>
        <h2 id="fin-summary-heading" className="text-base font-bold text-navy-900">
          Financial Performance Summary
        </h2>
        <p className="text-xs text-slate-500">
          Calculated dynamically across {revenueMetrics.reportedYearsCount} reported financial years ({profitLossMetrics.missingYearsCount} missing year excluded)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Highest Revenue Year"
          value={
            revenueMetrics.highestRevenueYear
              ? `FY ${revenueMetrics.highestRevenueYear.financialYear}`
              : '—'
          }
          explanation={
            revenueMetrics.highestRevenueYear
              ? `${formatIndianWords(revenueMetrics.highestRevenueYear.revenueInr)} (${revenueMetrics.highestRevenueYear.filingId}).`
              : 'No data available.'
          }
          icon={Trophy}
          accent="indigo"
        />

        <KpiCard
          label="Highest Profit Year"
          value={
            profitLossMetrics.highestProfitYear
              ? `FY ${profitLossMetrics.highestProfitYear.financialYear}`
              : '—'
          }
          explanation={
            profitLossMetrics.highestProfitYear
              ? `${formatIndianWords(profitLossMetrics.highestProfitYear.profitInr)} (${profitLossMetrics.highestProfitYear.filingId}).`
              : 'No data available.'
          }
          icon={Award}
          accent="emerald"
        />

        <KpiCard
          label="Average Revenue"
          value={formatChartValue(revenueMetrics.averageAnnualRevenueInr, unitKey)}
          explanation={`Mean across ${revenueMetrics.reportedYearsCount} reported years (total ${formatIndianWords(revenueMetrics.totalRevenueInr, { short: true })}).`}
          icon={IndianRupee}
          accent="teal"
        />

        <KpiCard
          label="Average Profit"
          value={formatChartValue(profitLossMetrics.averageProfitInr, unitKey)}
          explanation={`Mean across ${profitLossMetrics.reportedYearsCount} reported years (total ${formatIndianWords(profitLossMetrics.totalProfitInr, { short: true })}).`}
          icon={BarChart2}
          accent="navy"
        />

        <KpiCard
          label="Profitable Years"
          value={profitLossMetrics.profitableYearsCount}
          explanation={`FY ${profitLossMetrics.profitableYears.join(', ') || '—'}.`}
          icon={CheckCircle2}
          accent="emerald"
        />

        <KpiCard
          label="Loss-Making Years"
          value={profitLossMetrics.lossMakingYearsCount}
          explanation={`FY ${profitLossMetrics.lossMakingYears.join(', ') || '—'}${profitLossMetrics.missingYearsCount > 0 ? ` (${profitLossMetrics.missingFinancialYears.join(', ')} missing)` : ''}.`}
          icon={TrendingDown}
          accent="red"
        />

        <KpiCard
          label="Latest Profit Margin"
          value={
            typeof latest?.profitMarginPct === 'number'
              ? `${latest.profitMarginPct.toFixed(2)}%`
              : '—'
          }
          explanation={`FY ${latest?.financialYear ?? '—'} net margin (avg: ${profitMargins.averageMarginPct?.toFixed(2) ?? '—'}%, weighted: ${profitMargins.weightedMarginPct?.toFixed(2) ?? '—'}%).`}
          icon={Percent}
          accent="purple"
        />

        <KpiCard
          label="Overall Revenue Change"
          value={
            typeof overallRev?.percentageChange === 'number'
              ? `+${Math.round(overallRev.percentageChange).toLocaleString('en-IN')}%`
              : '—'
          }
          explanation={
            overallRev
              ? `${overallRev.fromFinancialYear} → ${overallRev.toFinancialYear} (${overallRev.multiple?.toFixed(1) ?? '—'}×, +${formatIndianWords(overallRev.absoluteChangeInr, { short: true })}).`
              : 'Insufficient span.'
          }
          icon={TrendingUp}
          accent="orange"
        />
      </div>
    </section>
  );
}
