/**
 * Pure financial growth and trend calculation utilities.
 *
 * Rules:
 * - Preserves full INR precision internally.
 * - Guards against division by zero and null/missing inputs.
 * - NEVER presents comparisons across missing financial years as consecutive YoY growth.
 * - Explicitly distinguishes base-negative swings (loss-to-profit / loss-to-loss).
 */

export function parseFinancialYearStart(fy) {
  if (typeof fy !== 'string') return null;
  const match = /^(\d{4})/.exec(fy.trim());
  return match ? Number(match[1]) : null;
}

export function buildSkippedFinancialYears(previousStartYear, currentStartYear) {
  if (
    typeof previousStartYear !== 'number' ||
    typeof currentStartYear !== 'number' ||
    currentStartYear - previousStartYear <= 1
  ) {
    return [];
  }

  const skipped = [];
  for (let year = previousStartYear + 1; year < currentStartYear; year += 1) {
    skipped.push(`${year}-${String((year + 1) % 100).padStart(2, '0')}`);
  }
  return skipped;
}

/**
 * Safe percentage change calculation.
 * Returns null if previous is missing, non-numeric, or zero.
 * Uses |previous| denominator for profit swings from a negative base while
 * reporting `baseWasNegative: true` so callers can explain direction clearly.
 */
export function calculateSafePercentChange(current, previous) {
  if (
    typeof current !== 'number' ||
    typeof previous !== 'number' ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    previous === 0
  ) {
    return {
      pct: null,
      absoluteDiff:
        typeof current === 'number' &&
        typeof previous === 'number' &&
        Number.isFinite(current) &&
        Number.isFinite(previous)
          ? current - previous
          : null,
      baseWasNegative: typeof previous === 'number' && previous < 0,
      status:
        previous === 0
          ? 'division_by_zero'
          : 'insufficient_data',
    };
  }

  const absoluteDiff = current - previous;
  const pct = (absoluteDiff / Math.abs(previous)) * 100;

  return {
    pct,
    absoluteDiff,
    baseWasNegative: previous < 0,
    status: 'computed',
  };
}

/**
 * Computes overall change between earliest and latest available financial records.
 */
export function calculateOverallChange(
  earliestRecord,
  latestRecord,
  metricKey = 'revenueInr',
  missingFinancialYears = []
) {
  if (!earliestRecord || !latestRecord) return null;

  const startValue = earliestRecord.normalized?.[metricKey] ?? null;
  const endValue = latestRecord.normalized?.[metricKey] ?? null;
  const startYear = parseFinancialYearStart(earliestRecord.financialYear);
  const endYear = parseFinancialYearStart(latestRecord.financialYear);
  const missingInSpan = missingFinancialYears.filter((fy) => {
    const fyStart = parseFinancialYearStart(fy);
    return (
      typeof fyStart === 'number' &&
      typeof startYear === 'number' &&
      typeof endYear === 'number' &&
      fyStart > startYear &&
      fyStart < endYear
    );
  });

  const change = calculateSafePercentChange(endValue, startValue);
  const multiple =
    typeof startValue === 'number' &&
    typeof endValue === 'number' &&
    startValue > 0
      ? endValue / startValue
      : null;

  return {
    metricKey,
    fromFinancialYear: earliestRecord.financialYear,
    toFinancialYear: latestRecord.financialYear,
    fromFilingId: earliestRecord.filingId,
    toFilingId: latestRecord.filingId,
    startValueInr: startValue,
    endValueInr: endValue,
    absoluteChangeInr: change.absoluteDiff,
    percentageChange: change.pct,
    baseWasNegative: change.baseWasNegative,
    multiple,
    elapsedYears:
      startYear !== null && endYear !== null ? endYear - startYear : null,
    missingYearsInSpan: missingInSpan,
    status: change.status,
  };
}

/**
 * Calculates year-over-year revenue and profit growth across sorted primary records.
 * Strictly separates consecutive YoY growth from multi-year gap comparisons.
 */
export function calculateYearOverYearSeries(analyticalFinancials = []) {
  const sorted = [...analyticalFinancials].sort((a, b) => {
    const sa = parseFinancialYearStart(a.financialYear) ?? Number.POSITIVE_INFINITY;
    const sb = parseFinancialYearStart(b.financialYear) ?? Number.POSITIVE_INFINITY;
    return sa - sb;
  });

  const series = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const current = sorted[i];
    const previous = i > 0 ? sorted[i - 1] : null;

    const currentStart = parseFinancialYearStart(current.financialYear);
    const previousStart = previous
      ? parseFinancialYearStart(previous.financialYear)
      : null;
    const yearGap =
      currentStart !== null && previousStart !== null
        ? currentStart - previousStart
        : null;
    const isConsecutive = yearGap === 1;
    const skippedFinancialYears = buildSkippedFinancialYears(
      previousStart,
      currentStart
    );

    const revChange = previous
      ? calculateSafePercentChange(
          current.normalized?.revenueInr ?? null,
          previous.normalized?.revenueInr ?? null
        )
      : { pct: null, absoluteDiff: null, baseWasNegative: false, status: 'base_year' };

    const profChange = previous
      ? calculateSafePercentChange(
          current.normalized?.profitInr ?? null,
          previous.normalized?.profitInr ?? null
        )
      : { pct: null, absoluteDiff: null, baseWasNegative: false, status: 'base_year' };

    series.push({
      financialYear: current.financialYear,
      filingId: current.filingId,
      previousFinancialYear: previous?.financialYear ?? null,
      previousFilingId: previous?.filingId ?? null,
      yearGap,
      isConsecutive,
      skippedFinancialYears,
      comparisonType: !previous
        ? 'base_year'
        : isConsecutive
          ? 'consecutive_yoy'
          : 'non_consecutive_span',
      // Consecutive-only YoY growth fields (strictly null when a year was skipped!)
      consecutiveYoYRevenueGrowthPct: isConsecutive ? revChange.pct : null,
      consecutiveYoYRevenueDiffInr: isConsecutive ? revChange.absoluteDiff : null,
      consecutiveYoYProfitGrowthPct: isConsecutive ? profChange.pct : null,
      consecutiveYoYProfitDiffInr: isConsecutive ? profChange.absoluteDiff : null,
      // Period-over-prior-available comparison (always tagged with comparisonType & skipped years)
      periodRevenueChangePct: revChange.pct,
      periodRevenueDiffInr: revChange.absoluteDiff,
      periodProfitChangePct: profChange.pct,
      periodProfitDiffInr: profChange.absoluteDiff,
      profitBaseWasNegative: profChange.baseWasNegative,
      revenueStatus: revChange.status,
      profitStatus: profChange.status,
    });
  }

  return series;
}

/**
 * Classifies overall revenue direction using transparent rule-based criteria.
 */
export function classifyRevenueTrend(yoySeries = [], overallChange = null) {
  const consecutive = yoySeries.filter(
    (row) => row.isConsecutive && typeof row.consecutiveYoYRevenueGrowthPct === 'number'
  );

  if (consecutive.length === 0) {
    return {
      direction: 'insufficient_data',
      label: 'Insufficient data',
      rationale: 'Not enough consecutive financial years to determine a revenue trend.',
      positivePeriods: 0,
      negativePeriods: 0,
      extremeAnomalyPresent: false,
    };
  }

  const positivePeriods = consecutive.filter(
    (row) => row.consecutiveYoYRevenueGrowthPct > 0
  ).length;
  const negativePeriods = consecutive.filter(
    (row) => row.consecutiveYoYRevenueGrowthPct < 0
  ).length;
  const extremeAnomalyPresent = consecutive.some(
    (row) =>
      row.consecutiveYoYRevenueGrowthPct <= -80 ||
      row.consecutiveYoYRevenueGrowthPct >= 1000
  );

  const overallPositive =
    typeof overallChange?.percentageChange === 'number' &&
    overallChange.percentageChange > 0;

  let direction = 'mixed';
  let label = 'Mixed';

  if (extremeAnomalyPresent && overallPositive) {
    direction = 'volatile_upward';
    label = 'Upward with extreme volatility';
  } else if (positivePeriods > negativePeriods && overallPositive) {
    direction = 'upward';
    label = 'Broadly upward';
  } else if (negativePeriods > positivePeriods && !overallPositive) {
    direction = 'downward';
    label = 'Broadly downward';
  }

  return {
    direction,
    label,
    positivePeriods,
    negativePeriods,
    totalConsecutiveComparisons: consecutive.length,
    extremeAnomalyPresent,
    rationale: `${positivePeriods} of ${consecutive.length} consecutive YoY periods grew, ${negativePeriods} declined${extremeAnomalyPresent ? ', with at least one extreme variance (>80% drop or >1,000% surge) affecting comparability' : ''}.`,
  };
}

/**
 * Extracts significant positive and negative financial movements for storytelling.
 */
export function findSignificantMovements(yoySeries = []) {
  const positive = [];
  const negative = [];

  for (const row of yoySeries) {
    if (row.comparisonType === 'base_year') continue;

    if (typeof row.periodRevenueChangePct === 'number') {
      if (row.periodRevenueChangePct >= 50) {
        positive.push({
          metric: 'revenue',
          financialYear: row.financialYear,
          previousFinancialYear: row.previousFinancialYear,
          filingId: row.filingId,
          previousFilingId: row.previousFilingId,
          changeInr: row.periodRevenueDiffInr,
          changePct: row.periodRevenueChangePct,
          isConsecutive: row.isConsecutive,
          skippedFinancialYears: row.skippedFinancialYears,
        });
      } else if (row.periodRevenueChangePct <= -20) {
        negative.push({
          metric: 'revenue',
          financialYear: row.financialYear,
          previousFinancialYear: row.previousFinancialYear,
          filingId: row.filingId,
          previousFilingId: row.previousFilingId,
          changeInr: row.periodRevenueDiffInr,
          changePct: row.periodRevenueChangePct,
          isConsecutive: row.isConsecutive,
          skippedFinancialYears: row.skippedFinancialYears,
        });
      }
    }

    if (typeof row.periodProfitChangePct === 'number') {
      if (row.periodProfitChangePct >= 100 && !row.profitBaseWasNegative) {
        positive.push({
          metric: 'profit',
          financialYear: row.financialYear,
          previousFinancialYear: row.previousFinancialYear,
          filingId: row.filingId,
          previousFilingId: row.previousFilingId,
          changeInr: row.periodProfitDiffInr,
          changePct: row.periodProfitChangePct,
          isConsecutive: row.isConsecutive,
          skippedFinancialYears: row.skippedFinancialYears,
        });
      } else if (row.periodProfitChangePct <= -50) {
        negative.push({
          metric: 'profit',
          financialYear: row.financialYear,
          previousFinancialYear: row.previousFinancialYear,
          filingId: row.filingId,
          previousFilingId: row.previousFilingId,
          changeInr: row.periodProfitDiffInr,
          changePct: row.periodProfitChangePct,
          isConsecutive: row.isConsecutive,
          skippedFinancialYears: row.skippedFinancialYears,
        });
      }
    }
  }

  positive.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  negative.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));

  return { positive, negative };
}
