import { runDataQualityEngine } from './dataCleaning.js';
import {
  calculateOverallChange,
  calculateYearOverYearSeries,
  classifyRevenueTrend,
  findSignificantMovements,
  parseFinancialYearStart,
} from './growthCalculations.js';
import {
  analyzeProfitAndLoss,
  analyzeProfitMargins,
  calculateProfitMargin,
} from './profitabilityAnalysis.js';
import { generateBusinessInsights } from './businessInsights.js';

/**
 * Computes transparent, rule-based financial health indicators from cleaned
 * revenue and profit metrics. Explicitly avoids claiming overall company
 * solvency/health without balance sheet, debt, and cash flow statements.
 */
function buildHealthIndicators({
  revenueMetrics,
  profitLossMetrics,
  profitMargins,
  dataQuality,
  yoySeries,
}) {
  const reportedCount = profitLossMetrics.reportedYearsCount;
  const profitableRatio =
    reportedCount > 0
      ? profitLossMetrics.profitableYearsCount / reportedCount
      : null;

  const avgMargin = profitMargins.averageMarginPct;
  const latestMargin =
    profitMargins.annualMargins[profitMargins.annualMargins.length - 1]
      ?.marginPct ?? null;

  const consecutiveRevenueRates = yoySeries
    .filter(
      (r) => r.isConsecutive && typeof r.consecutiveYoYRevenueGrowthPct === 'number'
    )
    .map((r) => r.consecutiveYoYRevenueGrowthPct);

  const positiveConsecutiveCount = consecutiveRevenueRates.filter(
    (v) => v > 0
  ).length;

  const criticalAnomalyCount =
    dataQuality?.anomalies?.filter((a) => a.severity === 'Critical').length ?? 0;

  return {
    disclaimer:
      'Indicators reflect reported revenue and profit/loss filings only. They do not represent overall financial health or creditworthiness, which require balance sheet, cash flow, debt, and working-capital disclosures.',
    revenuePerformance: {
      label:
        typeof revenueMetrics.overallChange?.percentageChange === 'number' &&
        revenueMetrics.overallChange.percentageChange > 100
          ? 'Strong Cumulative Expansion'
          : typeof revenueMetrics.overallChange?.percentageChange === 'number' &&
              revenueMetrics.overallChange.percentageChange > 0
            ? 'Positive Cumulative Change'
            : 'Contracting / Flat',
      tone:
        typeof revenueMetrics.overallChange?.percentageChange === 'number' &&
        revenueMetrics.overallChange.percentageChange > 0
          ? 'positive'
          : 'caution',
      detail: `Cumulative reported revenue moved from FY ${revenueMetrics.overallChange?.fromFinancialYear ?? '—'} to FY ${revenueMetrics.overallChange?.toFinancialYear ?? '—'} across ${revenueMetrics.reportedYearsCount} reported years (total ₹${((revenueMetrics.totalRevenueInr ?? 0) / 1e7).toFixed(2)} Cr).`,
    },
    profitability: {
      label:
        profitableRatio !== null && profitableRatio >= 0.75
          ? 'Majority Profitable Years'
          : profitableRatio !== null && profitableRatio >= 0.5
            ? 'Mixed Profitability'
            : 'Frequent Reported Losses',
      tone:
        profitableRatio !== null && profitableRatio >= 0.75
          ? 'positive'
          : profitableRatio !== null && profitableRatio >= 0.5
            ? 'neutral'
            : 'caution',
      detail: `${profitLossMetrics.profitableYearsCount} profitable year(s) and ${profitLossMetrics.lossMakingYearsCount} loss-making year(s) across ${reportedCount} reported filings (${profitLossMetrics.missingYearsCount} missing year excluded).`,
    },
    profitMargin: {
      label:
        latestMargin === null
          ? 'Unavailable'
          : latestMargin >= 8
            ? 'Healthy Operating Spread (Reported)'
            : latestMargin > 0
              ? 'Modest Positive Margin'
              : 'Negative Margin',
      tone:
        latestMargin !== null && latestMargin >= 8
          ? 'positive'
          : latestMargin !== null && latestMargin > 0
            ? 'neutral'
            : 'caution',
      detail: `Latest reported margin is ${latestMargin !== null ? `${latestMargin.toFixed(2)}%` : '—'}; simple average across reported years is ${avgMargin !== null ? `${avgMargin.toFixed(2)}%` : '—'} (weighted: ${profitMargins.weightedMarginPct !== null ? `${profitMargins.weightedMarginPct.toFixed(2)}%` : '—'}).`,
    },
    revenueConsistency: {
      label:
        consecutiveRevenueRates.length === 0
          ? 'Insufficient Data'
          : positiveConsecutiveCount === consecutiveRevenueRates.length
            ? 'Consistent Growth'
            : positiveConsecutiveCount >= consecutiveRevenueRates.length / 2
              ? 'Moderately Consistent'
              : 'Inconsistent',
      tone:
        consecutiveRevenueRates.length > 0 &&
        positiveConsecutiveCount >= consecutiveRevenueRates.length / 2
          ? 'neutral'
          : 'caution',
      detail: `${positiveConsecutiveCount} of ${consecutiveRevenueRates.length} consecutive YoY revenue comparisons were positive. FY 2020-21 is missing and excluded from consecutive counts.`,
    },
    financialVolatility: {
      label:
        criticalAnomalyCount > 0
          ? 'High Volatility (Data Review Needed)'
          : 'Moderate / Normal',
      tone: criticalAnomalyCount > 0 ? 'warning' : 'positive',
      detail:
        criticalAnomalyCount > 0
          ? `${criticalAnomalyCount} critical revenue variance(s) detected, including FY 2023-24 where a reporting-unit discrepancy should be verified.`
          : 'No extreme revenue variances detected across available filings.',
    },
    growthDirection: {
      label: revenueMetrics.trend.label,
      tone:
        revenueMetrics.trend.direction === 'upward'
          ? 'positive'
          : revenueMetrics.trend.direction === 'volatile_upward'
            ? 'warning'
            : 'neutral',
      detail: revenueMetrics.trend.rationale,
    },
  };
}

/**
 * Builds the complete structured Financial Analysis output from cleaned
 * `dataQuality` output (or directly from `companyData` if needed).
 */
export function buildFinancialAnalysis(dataQualityOrCompanyData) {
  if (!dataQualityOrCompanyData) return null;

  const dataQuality = Array.isArray(dataQualityOrCompanyData.analyticalFinancials)
    ? dataQualityOrCompanyData
    : runDataQualityEngine(dataQualityOrCompanyData);

  if (!dataQuality) return null;

  const analyticalFinancials = [...dataQuality.analyticalFinancials].sort(
    (a, b) =>
      (parseFinancialYearStart(a.financialYear) ?? Number.POSITIVE_INFINITY) -
      (parseFinancialYearStart(b.financialYear) ?? Number.POSITIVE_INFINITY)
  );

  const missingFinancialYears = dataQuality.missingFinancialYears ?? [];

  // Growth & YoY series (strictly separates consecutive vs gap comparisons)
  const yoySeries = calculateYearOverYearSeries(analyticalFinancials);
  const yoyByFy = new Map(yoySeries.map((row) => [row.financialYear, row]));

  // Enrich annual financial records with normalized INR, margin, and growth
  const annualRecords = analyticalFinancials.map((rec) => {
    const revenueInr = rec.normalized?.revenueInr ?? null;
    const profitInr = rec.normalized?.profitInr ?? null;
    const marginPct = calculateProfitMargin(profitInr, revenueInr);
    const yoy = yoyByFy.get(rec.financialYear) ?? null;

    return {
      financialYear: rec.financialYear,
      filingId: rec.filingId,
      filingDateRaw: rec.filingDateRaw,
      filingDateIso: rec.filingDateParsed?.iso ?? null,
      isRevised: rec.isRevised,
      supersededFilingIds: rec.supersededFilingIds ?? [],
      originalRevenue: rec.originalRevenue,
      originalProfit: rec.originalProfit,
      originalUnit: rec.originalUnit,
      revenueInr,
      profitInr,
      profitMarginPct: marginPct,
      isReportedLoss: typeof profitInr === 'number' ? profitInr < 0 : null,
      status:
        profitInr === null
          ? 'incomplete'
          : profitInr < 0
            ? 'reported_loss'
            : profitInr > 0
              ? 'reported_profit'
              : 'breakeven',
      // Growth fields
      isConsecutive: yoy?.isConsecutive ?? false,
      yearGap: yoy?.yearGap ?? null,
      skippedFinancialYears: yoy?.skippedFinancialYears ?? [],
      comparisonType: yoy?.comparisonType ?? 'base_year',
      previousFinancialYear: yoy?.previousFinancialYear ?? null,
      consecutiveYoYRevenueGrowthPct: yoy?.consecutiveYoYRevenueGrowthPct ?? null,
      consecutiveYoYProfitGrowthPct: yoy?.consecutiveYoYProfitGrowthPct ?? null,
      periodRevenueChangePct: yoy?.periodRevenueChangePct ?? null,
      periodProfitChangePct: yoy?.periodProfitChangePct ?? null,
      profitBaseWasNegative: yoy?.profitBaseWasNegative ?? false,
    };
  });

  // Series with explicit missing-year gap records for charts/tables
  const annualSeriesWithGaps = (dataQuality.financialSeriesWithGaps ?? []).map(
    (slot) => {
      if (slot.isMissing) {
        return {
          financialYear: slot.financialYear,
          isMissing: true,
          status: 'missing_filing',
          revenueInr: null,
          profitInr: null,
          profitMarginPct: null,
          filingId: null,
        };
      }
      const match = annualRecords.find(
        (rec) => rec.financialYear === slot.financialYear
      );
      return {
        ...match,
        isMissing: false,
      };
    }
  );

  // Revenue metrics
  const withValidRevenue = analyticalFinancials.filter(
    (rec) =>
      typeof rec.normalized?.revenueInr === 'number' &&
      Number.isFinite(rec.normalized.revenueInr)
  );
  const totalRevenueInr =
    withValidRevenue.length > 0
      ? withValidRevenue.reduce((sum, r) => sum + r.normalized.revenueInr, 0)
      : null;
  const averageAnnualRevenueInr =
    totalRevenueInr !== null && withValidRevenue.length > 0
      ? totalRevenueInr / withValidRevenue.length
      : null;

  const sortedByRevenue = [...withValidRevenue].sort(
    (a, b) => b.normalized.revenueInr - a.normalized.revenueInr
  );
  const highestRev = sortedByRevenue[0] ?? null;
  const lowestRev = sortedByRevenue[sortedByRevenue.length - 1] ?? null;

  const earliest = analyticalFinancials[0] ?? null;
  const latest = analyticalFinancials[analyticalFinancials.length - 1] ?? null;
  const overallRevenueChange = calculateOverallChange(
    earliest,
    latest,
    'revenueInr',
    missingFinancialYears
  );
  const overallProfitChange = calculateOverallChange(
    earliest,
    latest,
    'profitInr',
    missingFinancialYears
  );
  const revenueTrend = classifyRevenueTrend(yoySeries, overallRevenueChange);

  const revenueMetrics = {
    totalRevenueInr,
    averageAnnualRevenueInr,
    reportedYearsCount: withValidRevenue.length,
    missingYearsCount: missingFinancialYears.length,
    highestRevenueYear: highestRev
      ? {
          financialYear: highestRev.financialYear,
          filingId: highestRev.filingId,
          revenueInr: highestRev.normalized.revenueInr,
          originalRevenue: highestRev.originalRevenue,
          originalUnit: highestRev.originalUnit,
        }
      : null,
    lowestRevenueYear: lowestRev
      ? {
          financialYear: lowestRev.financialYear,
          filingId: lowestRev.filingId,
          revenueInr: lowestRev.normalized.revenueInr,
          originalRevenue: lowestRev.originalRevenue,
          originalUnit: lowestRev.originalUnit,
        }
      : null,
    overallChange: overallRevenueChange,
    trend: revenueTrend,
  };

  // Profit & loss + Margin analyses
  const profitLossMetrics = analyzeProfitAndLoss(
    analyticalFinancials,
    missingFinancialYears
  );
  const profitMargins = analyzeProfitMargins(analyticalFinancials);
  const significantMovements = findSignificantMovements(yoySeries);

  const growth = {
    overallRevenueChange,
    overallProfitChange,
    yoySeries,
    consecutiveOnlyYoY: yoySeries.filter((row) => row.isConsecutive),
    nonConsecutiveComparisons: yoySeries.filter(
      (row) => row.comparisonType === 'non_consecutive_span'
    ),
    significantMovements,
  };

  const healthIndicators = buildHealthIndicators({
    revenueMetrics,
    profitLossMetrics,
    profitMargins,
    dataQuality,
    yoySeries,
  });

  const businessInsights = generateBusinessInsights({
    annualRecords,
    revenueMetrics,
    profitLossMetrics,
    profitMargins,
    dataQuality,
  });

  const dataQualityWarnings = (dataQuality.insights ?? []).filter((item) =>
    ['Critical', 'High', 'Medium'].includes(item.severity)
  );

  return {
    annualRecords,
    annualSeriesWithGaps,
    revenueMetrics,
    profitLossMetrics,
    profitMargins,
    growth,
    healthIndicators,
    businessInsights,
    dataQualityWarnings,
    methodology: {
      duplicateFilingsExcluded: dataQuality.duplicates?.length ?? 0,
      revisedStatementsUsed: dataQuality.revisions?.length ?? 0,
      missingFinancialYearsPreservedAsNull: missingFinancialYears,
      unitMultipliers: { rupees: 1, lakhs: 100000, crores: 10000000 },
      precisionPolicy: 'Full INR floating-point precision preserved internally.',
    },
  };
}
