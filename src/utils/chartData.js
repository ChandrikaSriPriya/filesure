/**
 * Pure chart data transformation helpers for the Financial Performance section.
 * Keeps scaling, capping, unit conversion for display, and annotation metadata
 * completely outside React UI components.
 *
 * Rules:
 * - Never converts missing FY values (null) to 0.
 * - Preserves exact underlying INR values for tooltips and inspection.
 * - Always keeps original reported value + unit available.
 */

export const DISPLAY_UNITS = {
  lakhs: {
    key: 'lakhs',
    label: '₹ Lakhs',
    shortLabel: 'L',
    divisor: 1e5,
    word: 'lakh',
  },
  crores: {
    key: 'crores',
    label: '₹ Crores',
    shortLabel: 'Cr',
    divisor: 1e7,
    word: 'crore',
  },
};

export function scaleInr(valueInr, unitKey = 'lakhs') {
  if (typeof valueInr !== 'number' || !Number.isFinite(valueInr)) {
    return null;
  }
  const unit = DISPLAY_UNITS[unitKey] ?? DISPLAY_UNITS.lakhs;
  return Number((valueInr / unit.divisor).toFixed(3));
}

export function formatChartValue(valueInr, unitKey = 'lakhs', fallback = '—') {
  if (typeof valueInr !== 'number' || !Number.isFinite(valueInr)) {
    return fallback;
  }
  const unit = DISPLAY_UNITS[unitKey] ?? DISPLAY_UNITS.lakhs;
  const scaled = valueInr / unit.divisor;
  const abs = Math.abs(scaled);
  const sign = scaled < 0 ? '-' : '';
  const decimals = unitKey === 'crores' ? (abs < 1 ? 3 : 2) : abs < 10 ? 2 : 1;
  return `${sign}₹${abs.toFixed(decimals)} ${unit.shortLabel}`;
}

export function formatAxisNumber(scaledValue, unitKey = 'lakhs') {
  if (typeof scaledValue !== 'number' || !Number.isFinite(scaledValue)) return '';
  if (scaledValue === 0) return '0';
  const abs = Math.abs(scaledValue);
  const sign = scaledValue < 0 ? '-' : '';
  const suffix = unitKey === 'crores' ? 'Cr' : 'L';
  if (abs >= 1000) return `${sign}${Math.round(abs)}${suffix}`;
  if (abs >= 10) return `${sign}${Number(abs.toFixed(0))}${suffix}`;
  return `${sign}${Number(abs.toFixed(1))}${suffix}`;
}

/**
 * Builds the primary time-series array across FY 2016-17..2024-25 including
 * explicit missing-year gap slots (revenue/profit/margin = null).
 */
export function buildChartSeries(financialAnalysis, dataQuality, unitKey = 'lakhs') {
  if (!financialAnalysis?.annualSeriesWithGaps) return [];

  const highestRevFy = financialAnalysis.revenueMetrics?.highestRevenueYear?.financialYear;
  const highestProfitFy = financialAnalysis.profitLossMetrics?.highestProfitYear?.financialYear;
  const highestMarginFy = financialAnalysis.profitMargins?.highestMarginYear?.financialYear;
  const lowestMarginFy = financialAnalysis.profitMargins?.lowestMarginYear?.financialYear;

  const anomaliesByFy = new Map();
  for (const anomaly of dataQuality?.anomalies ?? []) {
    if (anomaly.severity === 'Critical' && anomaly.metric === 'revenue') {
      anomaliesByFy.set(anomaly.financialYear, anomaly);
    }
  }

  return financialAnalysis.annualSeriesWithGaps.map((slot) => {
    const shortFy = slot.financialYear;
    if (slot.isMissing) {
      return {
        financialYear: shortFy,
        label: `FY ${shortFy}`,
        isMissing: true,
        status: 'missing_filing',
        revenueDisplay: null,
        profitDisplay: null,
        marginPct: null,
        revenueInr: null,
        profitInr: null,
        filingId: null,
        isRevised: false,
        hasCriticalAnomaly: false,
        anomaly: null,
        isHighestRevenue: false,
        isHighestProfit: false,
        isHighestMargin: false,
        isLowestMargin: false,
      };
    }

    const anomaly = anomaliesByFy.get(shortFy) ?? null;

    return {
      financialYear: shortFy,
      label: `FY ${shortFy}`,
      isMissing: false,
      status: slot.status,
      revenueDisplay: scaleInr(slot.revenueInr, unitKey),
      profitDisplay: scaleInr(slot.profitInr, unitKey),
      marginPct:
        typeof slot.profitMarginPct === 'number'
          ? Number(slot.profitMarginPct.toFixed(2))
          : null,
      revenueInr: slot.revenueInr,
      profitInr: slot.profitInr,
      originalRevenue: slot.originalRevenue,
      originalProfit: slot.originalProfit,
      originalUnit: slot.originalUnit,
      filingId: slot.filingId,
      filingDateRaw: slot.filingDateRaw,
      isRevised: Boolean(slot.isRevised),
      supersededFilingIds: slot.supersededFilingIds ?? [],
      hasCriticalAnomaly: Boolean(anomaly),
      anomaly,
      isHighestRevenue: shortFy === highestRevFy,
      isHighestProfit: shortFy === highestProfitFy,
      isHighestMargin: shortFy === highestMarginFy,
      isLowestMargin: shortFy === lowestMarginFy,
      isLoss: typeof slot.profitInr === 'number' && slot.profitInr < 0,
    };
  });
}

export const YOY_CAP_LIMIT = 500;

/**
 * Builds YoY revenue growth chart data aligned with missing-year gaps.
 * Optionally caps extreme bars at ±500% for readability while always
 * preserving the TRUE exact percentage for labels and tooltips.
 */
export function buildYoYChartSeries(
  financialAnalysis,
  { capOutliers = true } = {}
) {
  if (!financialAnalysis?.growth?.yoySeries) return [];

  const yoyByFy = new Map(
    financialAnalysis.growth.yoySeries.map((row) => [row.financialYear, row])
  );

  const seriesWithGaps = financialAnalysis.annualSeriesWithGaps ?? [];

  return seriesWithGaps
    .filter((slot) => slot.isMissing || yoyByFy.get(slot.financialYear)?.comparisonType !== 'base_year')
    .map((slot) => {
      if (slot.isMissing) {
        return {
          financialYear: slot.financialYear,
          isMissing: true,
          plotValue: null,
          actualGrowthPct: null,
          isCapped: false,
          isConsecutive: false,
          comparisonType: 'missing_filing',
          skippedFinancialYears: [],
        };
      }

      const row = yoyByFy.get(slot.financialYear);
      const actual = row?.periodRevenueChangePct ?? null;
      const isCapped =
        capOutliers &&
        typeof actual === 'number' &&
        Math.abs(actual) > YOY_CAP_LIMIT;
      const plotValue =
        typeof actual !== 'number'
          ? null
          : isCapped
            ? actual > 0
              ? YOY_CAP_LIMIT
              : -YOY_CAP_LIMIT
            : Number(actual.toFixed(2));

      return {
        financialYear: slot.financialYear,
        previousFinancialYear: row?.previousFinancialYear ?? null,
        filingId: row?.filingId ?? null,
        previousFilingId: row?.previousFilingId ?? null,
        isMissing: false,
        plotValue,
        actualGrowthPct: actual,
        diffInr: row?.periodRevenueDiffInr ?? null,
        isCapped,
        isConsecutive: Boolean(row?.isConsecutive),
        yearGap: row?.yearGap ?? null,
        comparisonType: row?.comparisonType ?? 'consecutive_yoy',
        skippedFinancialYears: row?.skippedFinancialYears ?? [],
        previousRevenueInr:
          financialAnalysis.annualRecords.find(
            (r) => r.financialYear === row?.previousFinancialYear
          )?.revenueInr ?? null,
        currentRevenueInr:
          financialAnalysis.annualRecords.find(
            (r) => r.financialYear === row?.financialYear
          )?.revenueInr ?? null,
      };
    });
}
