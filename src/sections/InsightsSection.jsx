import { RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews.jsx';
import {
  DataQualityCharts,
  HealthIndicatorsGrid,
  InsightCardList,
  QualityOverviewCards,
  ResolutionHighlights,
} from '../components/insights/index.js';
import { COMPANY_META, getNavItemById } from '../data/navigation.js';

export function InsightsSection({
  dataQuality,
  financialAnalysis,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const section = getNavItemById('insights');

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        icon={section.icon}
        eyebrow={`${COMPANY_META.shortName} • Risk & Verification`}
        title="Data Quality & Risk Intelligence"
        description="Deterministic validation, duplicate resolution, revised statement reconciliation, missing-year gaps, chronology conflicts, and statistical financial variance flags."
        accent={section.accent}
        badge={
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${section.accent.badge}`}
          >
            {dataQuality?.summary?.totalInsightsCount ?? 0} detected items
          </span>
        }
        actions={
          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-navy-900 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      />

      {isLoading ? (
        <LoadingState message="Analyzing data quality and risk indicators…" />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty || !dataQuality ? (
        <EmptyState
          icon={section.icon}
          accent={section.accent}
          title="No records available for quality analysis"
          description={`Add verified filings to ${COMPANY_META.dataSourcePath} to run validation and anomaly detection.`}
        />
      ) : (
        <>
          <QualityOverviewCards summary={dataQuality.summary} />

          <DataQualityCharts
            insights={dataQuality.insights}
            severityCounts={dataQuality.summary.severityCounts}
          />

          <ResolutionHighlights dataQuality={dataQuality} />

          <InsightCardList insights={dataQuality.insights} />

          <HealthIndicatorsGrid
            healthIndicators={financialAnalysis?.healthIndicators}
          />
        </>
      )}
    </div>
  );
}
