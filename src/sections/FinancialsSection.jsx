import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews.jsx';
import {
  FinancialObservations,
  FinancialSummaryGrid,
  ProfitLossBarChart,
  ProfitMarginChart,
  RevenueLineChart,
  RevenueProfitComboChart,
  YearInspectorStrip,
  YoYGrowthBarChart,
} from '../components/financials/index.js';
import { COMPANY_META, getNavItemById } from '../data/navigation.js';
import {
  buildChartSeries,
  buildYoYChartSeries,
  DISPLAY_UNITS,
} from '../utils/chartData.js';

export function FinancialsSection({
  companyData,
  dataQuality,
  financialAnalysis,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const section = getNavItemById('financials');
  const [unitKey, setUnitKey] = useState('lakhs');
  const [capOutliers, setCapOutliers] = useState(true);
  const [selectedFy, setSelectedFy] = useState(null);

  const chartSeries = useMemo(
    () => buildChartSeries(financialAnalysis, dataQuality, unitKey),
    [financialAnalysis, dataQuality, unitKey]
  );

  const yoySeries = useMemo(
    () => buildYoYChartSeries(financialAnalysis, { capOutliers }),
    [financialAnalysis, capOutliers]
  );

  const selectedRecord = useMemo(
    () => chartSeries.find((row) => row.financialYear === selectedFy) ?? null,
    [chartSeries, selectedFy]
  );

  function handleSelectFy(fy) {
    setSelectedFy((prev) => (prev === fy ? null : fy));
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        icon={section.icon}
        eyebrow={`${COMPANY_META.shortName} • Financial Performance`}
        title="Financial Analytics & Visualizations"
        description="Interactive multi-year view of revenue, profit/loss, margins, and YoY growth derived from normalized, deduplicated, revised-selected filings."
        accent={section.accent}
        badge={
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${section.accent.badge}`}>
            FY 2016-17 – FY 2024-25
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Display unit selector"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 text-xs font-semibold"
            >
              {Object.values(DISPLAY_UNITS).map((unit) => (
                <button
                  key={unit.key}
                  type="button"
                  onClick={() => setUnitKey(unit.key)}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    unitKey === unit.key
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  {unit.label}
                </button>
              ))}
            </div>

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
          </div>
        }
      />

      {isLoading ? (
        <LoadingState message="Rendering financial analytics…" />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty || !financialAnalysis || !companyData ? (
        <EmptyState
          icon={section.icon}
          accent={section.accent}
          title="No financial filings available"
          description={`Add verified Accounts filings to ${COMPANY_META.dataSourcePath} to display interactive financial charts.`}
        />
      ) : (
        <>
          {/* Interactive FY selector chips */}
          <section
            aria-label="Financial year selector"
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-[var(--shadow-card)]"
          >
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Inspect FY:
            </span>
            <button
              type="button"
              onClick={() => setSelectedFy(null)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                selectedFy === null
                  ? 'border-navy-900 bg-navy-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              All
            </button>
            {chartSeries.map((row) => {
              const active = selectedFy === row.financialYear;
              return (
                <button
                  key={row.financialYear}
                  type="button"
                  onClick={() => handleSelectFy(row.financialYear)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                    active
                      ? 'border-indigo-700 bg-indigo-700 text-white'
                      : row.isMissing
                        ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        : row.hasCriticalAnomaly
                          ? 'border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50'
                  }`}
                >
                  <span>{row.financialYear}</span>
                  {row.isMissing && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  )}
                  {row.hasCriticalAnomaly && (
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                  )}
                </button>
              );
            })}
          </section>

          <YearInspectorStrip
            selectedRecord={selectedRecord}
            onClear={() => setSelectedFy(null)}
          />

          {/* 1. Primary Revenue Growth Line Chart (Full Width) */}
          <RevenueLineChart
            data={chartSeries}
            unitKey={unitKey}
            selectedFy={selectedFy}
            onSelectFy={handleSelectFy}
          />

          {/* 2 & 3. Profit & Loss + Revenue vs Profit (Responsive 2-col grid) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ProfitLossBarChart
              data={chartSeries}
              unitKey={unitKey}
              selectedFy={selectedFy}
              onSelectFy={handleSelectFy}
            />
            <RevenueProfitComboChart
              data={chartSeries}
              unitKey={unitKey}
              onSelectFy={handleSelectFy}
            />
          </div>

          {/* 4 & 5. Profit Margin + YoY Growth (Responsive 2-col grid) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ProfitMarginChart
              data={chartSeries}
              averageMarginPct={financialAnalysis.profitMargins.averageMarginPct}
              onSelectFy={handleSelectFy}
            />
            <YoYGrowthBarChart
              data={yoySeries}
              capOutliers={capOutliers}
              onToggleCap={setCapOutliers}
              onSelectFy={handleSelectFy}
            />
          </div>

          {/* 6. Financial Performance Summary (8 KPI cards) */}
          <FinancialSummaryGrid
            financialAnalysis={financialAnalysis}
            unitKey={unitKey}
          />

          {/* 7. Automatic Financial Observations */}
          <FinancialObservations
            businessInsights={financialAnalysis.businessInsights}
            healthDisclaimer={financialAnalysis.healthIndicators?.disclaimer}
          />
        </>
      )}
    </div>
  );
}
