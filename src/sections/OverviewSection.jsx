import { useMemo } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  Percent,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  AlertsPreview,
  CompanyHero,
  CompanyHighlights,
  KpiCard,
  PerformanceSummary,
  QuickNavGrid,
} from '../components/overview/index.js';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews.jsx';
import { COMPANY_META, getNavItemById } from '../data/navigation.js';
import {
  buildCompanyHighlights,
  buildPerformanceNarrative,
  formatIndianWords,
  formatLakhs,
} from '../utils/overviewFormatters.js';

export function OverviewSection({
  companyData,
  dataQuality,
  financialAnalysis,
  onDownloadOriginal,
  onSelectSection,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const section = getNavItemById('overview');

  const highlights = useMemo(
    () =>
      buildCompanyHighlights({
        companyData,
        dataQuality,
        financialAnalysis,
      }),
    [companyData, dataQuality, financialAnalysis]
  );

  const narrativeParagraphs = useMemo(
    () =>
      buildPerformanceNarrative({
        companyData,
        financialAnalysis,
        dataQuality,
      }),
    [companyData, financialAnalysis, dataQuality]
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-56 animate-pulse rounded-3xl bg-gradient-to-br from-navy-900/90 to-indigo-800/80" />
        <LoadingState message="Building company overview dashboard…" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (isEmpty || !companyData || !financialAnalysis) {
    return (
      <EmptyState
        icon={section.icon}
        accent={section.accent}
        title="No filing records available for overview"
        description={`Verify that ${COMPANY_META.dataSourcePath} contains valid MCA-style company filing records.`}
        action={
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        }
      />
    );
  }

  const { annualRecords, profitLossMetrics, revenueMetrics, healthIndicators } =
    financialAnalysis;

  const earliest = annualRecords[0] ?? null;
  const latest = annualRecords[annualRecords.length - 1] ?? null;
  const coverageLabel =
    earliest && latest
      ? `FY ${earliest.financialYear} to FY ${latest.financialYear}`
      : '—';

  const latestMarginLabel =
    typeof latest?.profitMarginPct === 'number'
      ? `${latest.profitMarginPct.toFixed(2)}%`
      : '—';

  const managementCount =
    (companyData.corporateEvents?.directorsJoined?.length ?? 0) +
    (companyData.corporateEvents?.directorsLeft?.length ?? 0) +
    (companyData.corporateEvents?.annualReturns?.length ?? 0);

  const quickNavCounts = {
    financials: companyData.financialFilings?.length ?? 0,
    timeline: companyData.originalFilings?.length ?? 0,
    management: managementCount,
    insights: dataQuality?.summary?.totalInsightsCount ?? 0,
    filings: companyData.originalFilings?.length ?? 0,
  };

  return (
    <div className="space-y-7 sm:space-y-8">
      {/* 1. Company Identity Header */}
      <CompanyHero
        companyInfo={companyData.companyInfo}
        coverageLabel={coverageLabel}
        reportedYearsCount={revenueMetrics.reportedYearsCount}
        missingYearsCount={profitLossMetrics.missingYearsCount}
        totalFilings={companyData.originalFilings.length}
        isLoading={isLoading}
        onRetry={onRetry}
        onDownloadOriginal={onDownloadOriginal}
      />

      {/* 2. Key Financial Metrics (6 KPI cards, 100% derived) */}
      <section aria-labelledby="kpi-section-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="kpi-section-heading"
              className="text-base font-bold text-navy-900"
            >
              Key Financial Metrics
            </h2>
            <p className="text-xs text-slate-500">
              Computed from deduplicated, normalized, revised-selected filings
            </p>
          </div>
          <span className="text-[11px] font-medium text-slate-400">
            Cumulative revenue:{' '}
            <span className="font-semibold text-slate-600 tabular-nums">
              {formatIndianWords(revenueMetrics.totalRevenueInr, { short: true })}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            label="Latest Revenue"
            value={formatIndianWords(latest?.revenueInr)}
            explanation={
              latest
                ? `Reported in FY ${latest.financialYear} (${latest.filingId}), highest recorded year.`
                : 'No revenue filing available.'
            }
            icon={IndianRupee}
            accent="indigo"
          />

          <KpiCard
            label="Latest Profit"
            value={formatLakhs(latest?.profitInr)}
            explanation={
              latest
                ? `Net reported ${latest.profitInr < 0 ? 'loss' : 'profit'} in FY ${latest.financialYear} (${latest.originalProfit} ${latest.originalUnit}).`
                : 'No profit filing available.'
            }
            icon={TrendingUp}
            accent="teal"
          />

          <KpiCard
            label="Latest Profit Margin"
            value={latestMarginLabel}
            explanation={
              latest
                ? `Calculated as (Profit / Revenue) × 100 for FY ${latest.financialYear}.`
                : 'Insufficient data.'
            }
            icon={Percent}
            accent="emerald"
          />

          <KpiCard
            label="Latest Financial Year"
            value={latest?.financialYear ?? '—'}
            explanation={`${revenueMetrics.reportedYearsCount} reported financial year${revenueMetrics.reportedYearsCount === 1 ? '' : 's'} available (${profitLossMetrics.missingYearsCount} missing).`}
            icon={CalendarCheck}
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
            explanation={`FY ${profitLossMetrics.lossMakingYears.join(', ') || '—'}${profitLossMetrics.missingYearsCount > 0 ? ` (missing FY ${profitLossMetrics.missingFinancialYears.join(', ')} excluded)` : ''}.`}
            icon={TrendingDown}
            accent="red"
          />
        </div>
      </section>

      {/* 3. Company Highlights */}
      <CompanyHighlights highlights={highlights} />

      {/* 4 & 5. Business Performance Summary + Important Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <PerformanceSummary
            paragraphs={narrativeParagraphs}
            disclaimer={healthIndicators?.disclaimer}
          />
        </div>
        <div className="lg:col-span-5">
          <AlertsPreview
            dataQuality={dataQuality}
            onOpenInsights={() => onSelectSection?.('insights')}
          />
        </div>
      </div>

      {/* 6. Quick Navigation */}
      <QuickNavGrid
        onSelectSection={onSelectSection}
        counts={quickNavCounts}
      />
    </div>
  );
}
